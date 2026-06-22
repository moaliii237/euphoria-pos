"use client";
export function PrintButton() {
  return <button className="btn btn-primary noprint" onClick={() => window.print()}>چاپ رسید فروش</button>;
}
