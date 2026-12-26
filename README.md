Ibis Mobility & Fleet Services (IBIS-Fleet)

Work-and-Pay (Rent-to-Own) & Fleet Asset Placement Platform — Greater Accra, Ghana
Operations Desk: Weija-Gbawe Municipal, Greater Accra
Live Portal: https://ibis-fleet.vercel.app

Overview

Ibis Mobility & Fleet Services connects vetted commercial drivers and dispatch riders across Greater Accra with compact cars, electric vehicles (EVs), and commercial motorbikes supplied by partner dealerships and private/diaspora asset owners.
The platform handles end-to-end driver KYC underwriting, vehicle inventory publishing, automated weekly remittance verification, and fleet governance.

Core Portals & Architecture

• Public Showcase (/): Brand overview, 3D fleet tracks (Compact Cars, EV / Hybrid, Motorbikes), and Work-and-Pay ownership roadmap.
• Driver Intake (/apply): Multi-step KYC onboarding capturing Ghana Card, DVLA license class, two verified guarantors, and 4-digit PIN setup.
• Asset Owner & Diaspora Listing (/list-vehicle): Intake flow for local fleet owners, dealerships, and diaspora vehicle owners.
• Driver Fleet Cockpit (/driver-portal): Authenticated driver dashboard featuring assigned vehicle terms, weekly remittance countdown, and Weekly MoMo Receipt Proof Upload (MTN MoMo, Telecel Cash, AT Money, Bank Transfer).
• Dealer Showcase (/dealer-view): PIN-protected commercial showcase for partner vehicle lots.
• Operations Admin Console (/admin): Full underwriting pipeline, 1-Tap Guarantor WhatsApp Verification, lot inventory management, owner submission approvals, and Weekly Remittance Verification Queue.

Tech Stack

• Frontend: React (Lazy-Loaded Modular Route Architecture), Vite, Tailwind CSS, Progressive Web App (PWA)
• Backend & Storage: Supabase (PostgreSQL, Row-Level Security, SECURITY DEFINER RPCs, Storage Buckets)
• Deployment: Vercel (main branch auto-deploy)

Local Development

bash
npm install
npm run dev
Use code with caution.
Build for production:
bash
npm run build
Use code with caution.
