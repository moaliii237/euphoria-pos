import type { PrintTemplate } from "@/lib/queries";

// Wraps a printable document (receipt / حواله) and, if the shop uploaded a letterhead for this
// document type, prints the live data ON TOP of that uploaded image. The image sits behind the
// content (both on screen as a preview and on the printout); top/bottom margins push the data clear
// of the letterhead's header and footer. With no template it is just a normal white sheet.
export function PrintDoc({ template, maxWidth = 820, children }: { template: PrintTemplate | null; maxWidth?: number; children: React.ReactNode }) {
  const useBg = Boolean(template?.enabled && template?.imageData);
  return (
    <div className={`printdoc card${useBg ? " has-letterhead" : ""}`} style={{ maxWidth }}>
      {useBg && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="letterhead-bg" src={template!.imageData!} alt="" aria-hidden="true" />
      )}
      <div
        className="printdoc-body"
        style={useBg ? { paddingTop: `${template!.topMm}mm`, paddingBottom: `${template!.bottomMm}mm` } : undefined}
      >
        {children}
      </div>
    </div>
  );
}
