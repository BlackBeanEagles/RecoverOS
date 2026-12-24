import "@fontsource-variable/inter/index.css";
import "./styles.css";
import "./operations.css";
import "./triage.css";
export const metadata = {
  icons: { icon: "/mark.svg" },
  title: "RecoverOS | Delivery operations",
  description: "From failed delivery to verified recovery.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
