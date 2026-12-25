export interface GstSplit {
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
}

// Within the seller's state the tax is half central, half state; across states it is one integrated tax.
export function splitGst(gstPaise: number, sellerState: string, placeOfSupply: string): GstSplit {
  if (sellerState !== placeOfSupply) return { cgstPaise: 0, sgstPaise: 0, igstPaise: gstPaise };
  const cgstPaise = Math.floor(gstPaise / 2);
  return { cgstPaise, sgstPaise: gstPaise - cgstPaise, igstPaise: 0 };
}
