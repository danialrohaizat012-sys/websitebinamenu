# BinaMenu Billing Architecture
Decision record: 16 December 2026. Approved by Danial.
## Commercial model
One owner account, unlimited outlets, one subscription per outlet. Lite RM29, Smart RM69, Pro RM99 per outlet/month. BinaPOS optional RM50 per outlet/month. Standard 8×8 cm PVC NFC RM20 each, no minimum. No sticker/acrylic/custom design options on public checkout; custom requests separate.
## Checkout
Multi-outlet cart, independent outlet names, plans, NFC quantities and POS choices. One owner contact and one consolidated payment. Five steps: configure outlets, owner/contact/address, review, bank transfer, receipt submission. WhatsApp support only in final workflow. Self-pickup RM0, Peninsular RM8, Sabah/Sarawak RM15 for one shipment; no shipping when no cards. Installation separately quoted. Multiple shipping addresses and bulk shipping cost policy unresolved.
## Payment
0–99 active outlets: manual OCBC transfer to ROI Resources, account 7551073974. At 100 active outlets migrate to CHIP automatic verification and recurring billing. No debit card data. Admin must match actual bank transaction, amount and unique reference, not receipt image alone. One transaction cannot settle twice. Private receipt storage, authenticated owner access, admin authorization, server-calculated totals and atomic verification required.
## Renewal
One billing cycle per owner; one consolidated monthly invoice itemized by outlet and add-on. Hardware not recurring. New outlets prorated to existing renewal date: monthly price × remaining days / actual cycle days, rounded to sen. Example RM99 × 16/31 = RM51.10. Reminders 7 and 3 days before due, due date, 7-day grace period, suspend unpaid outlets after grace, preserve data and reactivate on verified payment. Upgrade/downgrade/cancellation timing, month-end anchor handling, partial payment allocation and late payment rules require final specification before production.
## Implementation status
Marketing checkout.html preview supports multi-outlet cart and consolidated totals as of commit 3e493554f863db65d20ef29a4617ed8a8e5dc255. Payment blocked with explicit warning; receipt input disabled. No database order persistence, private storage, admin verification, subscription activation, consolidated invoice generation, prorata engine or reminders implemented by this change. Landing page still has legacy checkout; deployment and browser testing unverified. Do not promote or accept payments until end-to-end verification. 
## Next steps
- Implement authenticated owner and outlet relationships in app.
- Server-side order pricing and immutable invoice lines, unique payment reference, private receipt uploads.
- Admin reconciliation and atomic activation, audit logs, idempotency.
- Renewal generation, prorata, grace and suspension enforcement.
- Replace landing checkout only after end-to-end tests.
- CHIP integration before reaching 100 active outlets.
