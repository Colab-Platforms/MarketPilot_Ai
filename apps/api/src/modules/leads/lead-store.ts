import { leadStatusSchema, type Lead, type LeadStatus } from '@marketpilot/contracts';
import type { TenantTx } from '@/infra/prisma';

interface Owner {
  workspaceId: string;
  brandId: string;
  searchId: string;
}

type Details = Omit<Lead, 'id' | 'status' | 'foundAt'>;

const detailsOf = (lead: Lead | Details): Details => ({
  companyName: lead.companyName,
  contactName: lead.contactName,
  email: lead.email,
  phone: lead.phone,
  website: lead.website,
  location: lead.location,
  leadType: lead.leadType,
  industry: lead.industry,
  sourceUrl: lead.sourceUrl,
  score: lead.score,
});

const sameDetails = (a: Details, b: Details): boolean => (Object.keys(a) as (keyof Details)[]).every((key) => a[key] === b[key]);

// Saves what SellBird returned. A lead we already hold keeps its status and its first search; only its details can change.
export async function saveLeads(tx: TenantTx, owner: Owner, leads: Lead[]): Promise<void> {
  if (leads.length === 0) return;
  const { workspaceId, brandId, searchId } = owner;
  const held = await tx.lead.findMany({ where: { brandId, leadId: { in: leads.map((lead) => lead.id) } } });
  const heldById = new Map(held.map((row) => [row.leadId, row]));

  const fresh = leads.filter((lead) => !heldById.has(lead.id));
  if (fresh.length > 0) {
    await tx.lead.createMany({
      data: fresh.map((lead) => ({
        brandId,
        workspaceId,
        searchId,
        leadId: lead.id,
        ...detailsOf(lead),
        status: lead.status,
        foundAt: new Date(lead.foundAt),
      })),
      skipDuplicates: true,
    });
  }
  for (const lead of leads) {
    const row = heldById.get(lead.id);
    if (row && !sameDetails(detailsOf(lead), detailsOf(toLead(row)))) {
      await tx.lead.update({ where: { brandId_leadId: { brandId, leadId: lead.id } }, data: detailsOf(lead) });
    }
  }
}

interface LeadRow extends Details {
  leadId: string;
  status: string;
  foundAt: Date;
}

function toLead(row: LeadRow): Lead {
  const status = leadStatusSchema.safeParse(row.status);
  return { id: row.leadId, ...detailsOf(row), status: status.success ? status.data : 'new', foundAt: row.foundAt.toISOString() };
}

export async function readLeads(tx: TenantTx, brandId: string): Promise<Lead[]> {
  return (await tx.lead.findMany({ where: { brandId } })).map(toLead);
}

export async function setLeadStatus(tx: TenantTx, brandId: string, leadId: string, status: LeadStatus): Promise<boolean> {
  const { count } = await tx.lead.updateMany({ where: { brandId, leadId }, data: { status } });
  return count > 0;
}
