import type {Metadata} from "next";
import Link from "next/link";
import {FileText, Download, ExternalLink, ArrowLeft} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "Business Registration | Ballanki A1 Furnitures",
  description: "View and download the Udyam registration and Andhra Pradesh Labour Department establishment certificate supplied by Ballanki A1 Furnitures.",
  alternates: {canonical: "/business-certificates"},
};
const certificates = [
  {title: "Udyam Registration Certificate", issuer: "Ministry of Micro, Small & Medium Enterprises, Government of India", number: "UDYAM-AP-15-0053049", date: "23 November 2026", file: "/certificates/ballanki-udyam-registration.pdf", description: "Enterprise registration document for BALLANKI A1 FURNITURES."},
  {title: "Labour Department Registration Certificate", issuer: "Government of Andhra Pradesh, Labour Department", number: "AP-16-03-032-04571563", date: "23 November 2026", file: "/certificates/ballanki-labour-certificate.pdf", description: "Form C establishment registration under the AP Shops and Establishments Act, 1988. The document states validity through 31 March 2029."},
];
export default function BusinessCertificatesPage() {
  return <div className="min-h-screen bg-[#f7f9f8] font-inter text-[#123337]">
    <Navbar/>
    <main className="mx-auto max-w-5xl px-4 py-8 pb-28 sm:px-6 sm:py-12">
      <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[#315b49]"><ArrowLeft size={17}/>Back to shopping</Link>
      <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-[#527365]">Business information</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Business Registration</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-600">Registration documents supplied by Ballanki A1 Furnitures. Open the original PDFs to review the details or download a copy for your records.</p>
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {certificates.map(c => <article key={c.file} className="flex min-w-0 flex-col rounded-2xl border border-[#dce5df] bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-[#edf4ef] text-[#214f40]"><FileText size={24}/></div>
          <h2 className="text-xl font-semibold">{c.title}</h2>
          <p className="mt-2 text-xs leading-6 text-slate-500">{c.issuer}</p>
          <dl className="mt-5 space-y-3 text-sm"><div><dt className="text-xs text-slate-500">Registration number</dt><dd className="mt-1 break-all font-semibold">{c.number}</dd></div><div><dt className="text-xs text-slate-500">Date shown on certificate</dt><dd className="mt-1">{c.date}</dd></div></dl>
          <p className="mb-6 mt-4 text-sm leading-6 text-slate-600">{c.description}</p>
          <div className="mt-auto flex flex-wrap gap-3"><a href={c.file} target="_blank" rel="noopener noreferrer" aria-label={`View ${c.title} PDF in a new tab`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#214f40] px-4 py-3 text-sm font-semibold text-white hover:bg-[#193e32]"><ExternalLink size={16}/>View PDF</a><a href={c.file} download className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#dce5df] px-4 py-3 text-sm font-semibold hover:bg-[#edf4ef]" aria-label={`Download ${c.title} PDF`}><Download size={16}/>Download</a></div>
        </article>)}
      </div>
      <p className="mt-6 text-xs leading-6 text-slate-500">These business registration documents are provided for transparency. They are not product quality certificates or a claim of government endorsement. For questions about the documents, <Link href="/contact" className="font-semibold text-[#214f40] underline">contact the store</Link>.</p>
    </main><Footer/>
  </div>;
}
