import { z } from 'zod';

// GST state codes: the first two digits of a GSTIN.
export const GST_STATES = {
  '01': 'Jammu and Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand',
  '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', '10': 'Bihar', '11': 'Sikkim',
  '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur', '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya',
  '18': 'Assam', '19': 'West Bengal', '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh',
  '24': 'Gujarat', '26': 'Dadra and Nagar Haveli and Daman and Diu', '27': 'Maharashtra', '29': 'Karnataka',
  '30': 'Goa', '31': 'Lakshadweep', '32': 'Kerala', '33': 'Tamil Nadu', '34': 'Puducherry',
  '35': 'Andaman and Nicobar Islands', '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh',
} as const;
export type GstStateCode = keyof typeof GST_STATES;

const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const stateCodeSchema = z.string().refine((code): code is GstStateCode => code in GST_STATES, 'Choose a state');

// Who the invoice is made out to. GSTIN is for registered businesses that claim input credit.
export const billingDetailsSchema = z
  .object({
    legalName: z.string().trim().min(2).max(160),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .refine((v) => v === '' || GSTIN.test(v), 'Enter a valid 15-character GSTIN'),
    addressLine: z.string().trim().min(3).max(200),
    city: z.string().trim().min(2).max(80),
    pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit PIN code'),
    stateCode: stateCodeSchema,
  })
  .refine((d) => d.gstin === '' || d.gstin.startsWith(d.stateCode), {
    path: ['gstin'],
    message: 'This GSTIN belongs to a different state',
  });
export type BillingDetails = z.infer<typeof billingDetailsSchema>;

export const invoicePartySchema = z.object({
  name: z.string(),
  gstin: z.string(),
  email: z.string(),
  addressLines: z.array(z.string()),
});
export type InvoiceParty = z.infer<typeof invoicePartySchema>;

export const invoiceSummarySchema = z.object({
  id: z.string().uuid(),
  number: z.string(),
  issuedAt: z.string(),
  description: z.string(),
  totalPaise: z.number().int(),
});
export type InvoiceSummary = z.infer<typeof invoiceSummarySchema>;

export const invoiceSchema = invoiceSummarySchema.extend({
  // A sandbox payment: the page says it is not a valid tax invoice.
  isTest: z.boolean(),
  seller: invoicePartySchema,
  buyer: invoicePartySchema,
  periodStart: z.string().nullable(),
  periodEnd: z.string().nullable(),
  placeOfSupply: z.string(),
  sac: z.string(),
  basePaise: z.number().int(),
  cgstPaise: z.number().int(),
  sgstPaise: z.number().int(),
  igstPaise: z.number().int(),
  gstPercent: z.number(),
  paidAt: z.string(),
  paymentReference: z.string(),
});
export type Invoice = z.infer<typeof invoiceSchema>;
