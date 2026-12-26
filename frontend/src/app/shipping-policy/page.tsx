"use client";

import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";

export default function ShippingPolicyPage() {
  return (
    <div className="flex flex-col min-h-screen bg-white font-garamond text-[#1A1A1A]">
      <Navbar />
      <main className="flex-1 py-12 px-4">
        <div className="max-w-4xl mx-auto bg-white border border-[#dce5df] p-4 sm:p-8 md:p-12 rounded-3xl shadow-xs space-y-8">
          <div className="text-center space-y-2 border-b border-[#edf4ef] pb-6">
            <span className="text-[10px] font-bold tracking-widest text-[#0D0D0D] bg-[#edf4ef] border border-[#dce5df] px-2.5 py-1 rounded-md uppercase inline-block">
              LEGAL DOCUMENTATION
            </span>
            <h1 className="font-cormorant text-3xl md:text-4xl font-bold text-[#1A1A1A]">Shipping &amp; Delivery Policy</h1>
            <p className="text-xs text-[#808080]">Last Updated: August 2026</p>
          </div>

          <div className="space-y-8 text-xs md:text-sm text-[#666666] leading-relaxed">
            <section className="space-y-2">
              <h2 className="font-cormorant text-xl font-bold text-[#1A1A1A]">1. Distance-Based Delivery Charges</h2>
              <p>
                At Ballanki A1 Furnitures, delivery charges are calculated transparently based on the one-way road distance from our store to your delivery PIN code:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li><strong>Standard Rate</strong>: ₹70 per km (one-way road distance, rounded to 2 decimal places).</li>
                <li><strong>10% Off Delivery Charges</strong>: On selected cart values above ₹1,00,000 (up to ₹1,50,000), you receive 10% off the <em>delivery charge only</em> (not product prices).</li>
                <li><strong>25% Off Delivery Charges</strong>: On selected cart values above ₹1,50,000, you receive 25% off the <em>delivery charge only</em> (not product prices).</li>
                <li><strong>Transit Insurance</strong>: Every shipment is carefully protected and insured from our workshop to your doorstep.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-cormorant text-xl font-bold text-[#1A1A1A]">2. Processing &amp; Dispatch Timelines</h2>
              <p>
                To maintain the integrity of our hand-loomed and fine artisan goods, our standard timelines are structured as follows:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li><strong>Ready-to-Ship Items</strong>: Dispatched within 24 to 48 business hours from our central warehouse.</li>
                <li><strong>Bespoke / Custom Orders</strong>: Custom sofa upholstery, bespoke wood finishes, and personalized embellishments require between 7 to 15 business days for bespoke craftsmanship before shipment.</li>
                <li><strong>Oversized Furniture</strong>: High-value furniture pieces are thoroughly polished, double-checked for structural perfection, and secured in heavy-duty padded transport crates prior to shipping.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-cormorant text-xl font-bold text-[#1A1A1A]">3. Delivery Estimates</h2>
              <p>
                Once dispatched, domestic shipments generally arrive within:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li><strong>Metro Cities</strong>: 2 to 4 business days.</li>
                <li><strong>Rest of India</strong>: 4 to 7 business days depending on location accessibility.</li>
                <li>Please note that national holidays, severe weather conditions, and extreme logistics delays are exempt from standard delivery timelines.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-cormorant text-xl font-bold text-[#1A1A1A]">4. Carriers &amp; Real-Time Tracking</h2>
              <p>
                We partner exclusively with premium secure-shipping logistics networks such as Blue Dart, Sequel Logistics, and Delhivery.
              </p>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
