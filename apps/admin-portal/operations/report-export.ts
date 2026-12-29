import type { ReportTable } from "../../../packages/contracts/reporting";
const esc = (value: string | number) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
export function reportWorkbook(tables: ReportTable[]) {
  return (
    '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' +
    tables
      .map(
        (t) =>
          '<Worksheet ss:Name="' +
          esc(t.title) +
          '"><Table>' +
          [t.head, ...t.values]
            .map(
              (row) =>
                "<Row>" +
                row
                  .map(
                    (v) =>
                      '<Cell><Data ss:Type="' +
                      (typeof v === "number" ? "Number" : "String") +
                      '">' +
                      esc(v) +
                      "</Data></Cell>",
                  )
                  .join("") +
                "</Row>",
            )
            .join("") +
          "</Table></Worksheet>",
      )
      .join("") +
    "</Workbook>"
  );
}
export function downloadReport(tables: ReportTable[], from: string, to: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([reportWorkbook(tables)], { type: "application/vnd.ms-excel" }));
  a.download = "POSCORE-" + from + "-" + to + ".xml";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
