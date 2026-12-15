import type {Metadata} from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PhD Research",
  description: "Private research notebook",
};

export default function Layout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body>
        <header>
          <strong>PhD research</strong>
          <nav aria-label="Main navigation">
            <a href="/experiments">Experiments</a>
            <a href="/schemas">Schemas</a>
            <a href="/data">Data</a>
            <a href="/journal">Journal</a>
            <a href="/literature">Literature</a>
            <a href="/repositories">Code</a>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
