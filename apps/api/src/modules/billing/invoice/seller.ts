// The legal entity on every invoice. Each invoice keeps its own copy, so a change here only affects new ones.
export const SELLER = {
  name: 'Colab Platforms Ltd',
  gstin: '27AAACJ0114B1ZG',
  stateCode: '27',
  addressLines: ['B-202, Takshashila, Samant Estate,', 'Goregaon East, Mumbai - 400063'],
  // Services Accounting Code for the invoice line. Left off the invoice while empty.
  sac: '',
} as const;
