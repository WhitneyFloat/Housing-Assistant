import "./globals.css";

export const metadata = {
  title: "Housing Assist",
  description: "WWM IHS/Tribal facility housing lookup",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
