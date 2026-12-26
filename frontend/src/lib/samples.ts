import type { SampleId } from "./types";

export type SampleDocument = {
  id: SampleId;
  title: string;
  subtitle: string;
  pages: number;
  filename: string;
  blurb: string;
  text: string;
};

export const SAMPLE_DOCUMENTS: SampleDocument[] = [
  {
    id: "salary-kit",
    title: "Bank Salary Account Opening Kit",
    subtitle: "28 pages · 10 signature boxes",
    pages: 28,
    filename: "salary-account-opening-kit.pdf",
    blurb:
      "Classic bundled Demat & Trading Account on pages 14–19, ₹750/yr AMC, paid SMS alerts, and a 10-box signature map.",
    text: `HORIZON NATIONAL BANK
SALARY ACCOUNT OPENING KIT — RETAIL BRANCH USE
Document ID: HNB-SAK-2026-1142
Pages: 28
Applicant is opening a salary savings account for monthly pay credit.

PAGE 1 — COVER AND INDEX
This kit contains the savings account application, KYC, nomination, optional digital services, and investment-account schedules. Branch staff may request signatures on every marked box. The applicant should read each schedule before signing.

PAGE 2 — APPLICANT DETAILS
Name, PAN, Aadhaar, employer, salary credit instruction. Product selected: Salary Savings Account. Average monthly balance: NIL for salary variant, subject to continued salary credit.

PAGE 3 — SAVINGS ACCOUNT TERMS
Clause 3.1 The Bank will open a salary savings account in the applicant's name.
Clause 3.4 Non-maintenance of salary credit for 3 consecutive months converts the account to a regular savings account with ₹10,000 AMB and ₹350 + GST quarterly penalty.
Signature Box 1 — Page 3: Applicant signature accepting savings account terms. MANDATORY to open the salary account.

PAGE 4 — KYC AND FATCA
Clause 4.2 Applicant confirms identity documents and tax residency.
Signature Box 2 — Page 4: KYC / FATCA declaration. MANDATORY.

PAGE 5 — NOMINATION
Clause 5.1 Nomination is optional under banking rules. Applicant may nominate later.
Signature Box 3 — Page 5: Nomination form. OPTIONAL. Recommended, not a trap, but not required to open the account.

PAGE 6 — DEBIT CARD REQUEST
Clause 6.3 Classic debit card annual fee ₹199 + GST from year 2. First year complimentary.
Signature Box 4 — Page 6: Debit card issuance. OPTIONAL. Skip if you already have a card or do not want one.

PAGE 7 — INTERNET AND MOBILE BANKING
Clause 7.1 Digital banking can be enabled later at the branch or app.
Signature Box 5 — Page 7: Internet / mobile banking consent. OPTIONAL.

PAGE 8 — SMS ALERTS
Clause 8.2 Transaction SMS alerts are billed at ₹20 + GST per month, auto-debited from the savings account, and renew unless cancelled in writing.
Clause 8.4 Email alerts are free. SMS alerts are a paid add-on, pre-ticked on this kit.
Signature Box 6 — Page 8: Paid SMS alert enrolment. OPTIONAL TRAP. Skip unless you want the monthly SMS charge. Estimated ₹240 + GST per year.

PAGE 9 — AUTO SWEEP AND FIXED DEPOSIT
Clause 9.3 Balances above ₹25,000 may be auto-swept into a 180-day FD. Premature closure attracts 1% penalty.
Signature Box 7 — Page 9: Auto-sweep consent. OPTIONAL.

PAGE 10–13 — SCHEDULE OF CHARGES AND PRIVACY
Standard charges for cash, IMPS, cheque books. No extra product is opened by signing the charge schedule acknowledgement on page 13, which is covered by Signature Box 1.

PAGE 14 — DEMAT AND TRADING ACCOUNT COVER
IMPORTANT BUNDLED PRODUCT
This schedule opens a Horizon Securities Demat Account and Trading Account linked to the salary account. It is NOT required to receive salary.
Clause 14.1 By signing the demat / trading consent, the applicant authorises the Bank and Horizon Securities to open a demat account and a trading account.
Clause 14.6 The salary account opening is not conditional on the investment accounts. Staff must not present this as mandatory.

PAGE 15 — DEMAT ACCOUNT OPENING FORM
Clause 15.2 Demat Annual Maintenance Charge (AMC): ₹750 + GST per year, charged even if the demat account has zero holdings.
Clause 15.5 First-year AMC waiver applies only if the account is opened under a promotional code that is not printed on this kit.

PAGE 16 — TRADING ACCOUNT AND BROKERAGE
Clause 16.3 Equity delivery brokerage 0.30%. Intraday 0.03%. Unused trading accounts still attract demat AMC.
Clause 16.8 The Bank may share KYC with Horizon Securities upon this consent.

PAGE 17 — POWER OF ATTORNEY / DDPI
Clause 17.1 Optional DDPI allowing the broker to debit securities. Not required for a salary account.

PAGE 18 — SIGNATURE MAP FOR INVESTMENT ACCOUNTS
Signature Box 8 — Page 18: Demat account opening consent. OPTIONAL TRAP. Skip unless you asked for a demat account. Signing this starts the ₹750/yr AMC.
Signature Box 9 — Page 18: Trading account consent. OPTIONAL TRAP. Skip unless you intend to trade.

PAGE 19 — STANDING INSTRUCTIONS FOR AMC AND BROKERAGE
Clause 19.2 Applicant authorises auto-debit of demat AMC, SMS charges, and brokerage from the salary account.
Signature Box 10 — Page 19: Standing instruction to auto-debit investment and alert charges. OPTIONAL TRAP. Do not sign if you skipped boxes 8 and 9.

PAGE 20–28 — ANNEXURES, SPECIMEN SIGNATURE CARD, AND BRANCH ACKNOWLEDGEMENT
Specimen signature card is required for the savings account and is collected separately from the 10 kit boxes. Annexures repeat the demat tariff.

END OF KIT
If the applicant wants only a salary account, Signature Boxes 1 and 2 are mandatory. Boxes 3–7 are optional conveniences. Boxes 6, 8, 9 and 10 are the paid traps: SMS alerts, demat, trading, and auto-debit of those charges.
`,
  },
  {
    id: "health-renewal",
    title: "Health Insurance Renewal Policy",
    subtitle: "Family floater · room-rent and co-pay traps",
    pages: 18,
    filename: "health-insurance-renewal-policy.pdf",
    blurb:
      "Room-rent sub-limit, 20% co-pay, and a 36-month waiting period buried in the renewal fine print.",
    text: `SURAKSHA HEALTH INSURANCE COMPANY LIMITED
FAMILY FLOATER RENEWAL POLICY SCHEDULE AND WORDINGS
Policy No: SHI/FF/2026/883201
Renewal premium due: ₹28,640 including GST
Sum insured: ₹5,00,000
Pages: 18

PAGE 1 — RENEWAL INVITATION
Your family floater is due for renewal. Continuity benefits apply only if renewed before the due date. Please read the revised wordings. Some limits have changed from last year.

PAGE 2 — SCHEDULE
Insured: Self, spouse, one child.
Plan: Suraksha Family Plus.
Room category printed on the schedule: "As per policy terms".

PAGE 3 — PREMIUM AND GRACE
Grace period 30 days. Coverage is not active during a break in policy.

PAGE 4 — ROOM RENT SUB-LIMIT
Clause 4.2 Room rent, boarding and nursing charges are limited to 1% of the sum insured per day, i.e. ₹5,000 per day on a ₹5 lakh policy.
Clause 4.3 If the insured occupies a room with a higher tariff, all associated medical expenses — including surgeon, anaesthetist, OT and ICU-linked charges — are paid in the same proportion as the eligible room rent bears to the actual room rent.
Example: a ₹10,000 room on a ₹5,000 cap can cut the entire hospital bill by 50%. This is a room-rent sub-limit trap.

PAGE 5 — ICU
ICU charges capped at 2% of sum insured per day.

PAGE 6 — CO-PAY CLAUSE
Clause 6.1 A compulsory co-payment of 20% applies to every admissible claim for insured persons aged 46 years and above.
Clause 6.2 Co-pay also applies if treatment is taken in a non-network hospital, regardless of age.
Last year's schedule did not show a co-pay. This renewal introduces 20% co-pay for the primary insured.

PAGE 7 — WAITING PERIODS
Clause 7.3 Pre-existing diseases are covered only after 36 months of continuous coverage.
Clause 7.4 Specific illnesses including cataract, hernia, joint replacement: 24 months.
Clause 7.6 If the policy is ported or the sum insured is increased, waiting periods restart on the enhanced portion.

PAGE 8 — DISEASE-WISE SUB-LIMITS
Cataract ₹40,000 per eye. Knee replacement ₹1,50,000.

PAGE 9 — NON-PAYABLE ITEMS
Gloves, admission kit, documentation charges, and attendant food are not payable.

PAGE 10 — RESTORATION
Restoration of sum insured once per year, only for a different illness.

PAGE 11 — CLAIM NOTICE
Notice within 24 hours of emergency admission.

PAGE 12 — RENEWAL LOADING
The insurer may load renewal premium based on claims. No claim bonus is 10% per claim-free year up to 50%.

PAGE 13–18 — DEFINITIONS, EXCLUSIONS, GRIEVANCE
Standard exclusions include cosmetic treatment, suicide, adventure sports.

WHAT TO QUESTION BEFORE PAYING THE RENEWAL
Ask for a written waiver or buy-back of the 1% room-rent cap, confirm whether 20% co-pay can be removed, and get waiting-period continuity in writing. Estimated extra out-of-pocket on a typical metro hospitalisation: ₹45,000 or more because of room-rent proportionate deduction plus co-pay.
`,
  },
  {
    id: "bengaluru-rent",
    title: "Bengaluru Residential Rental Agreement",
    subtitle: "11-month lease · escalation and deposit traps",
    pages: 12,
    filename: "bengaluru-residential-rental-agreement.pdf",
    blurb:
      "10% auto-escalation, forfeiture of one month's rent as painting charges, and an asymmetric notice period.",
    text: `RESIDENTIAL LEASE AGREEMENT
Bengaluru, Karnataka
This 11-month leave-and-licence / rental agreement is made between the Licensor (owner) and the Licensee (tenant) for a 2BHK at Indiranagar.

PAGE 1 — PARTIES AND PREMISES
Monthly rent: ₹42,000
Security deposit: ₹2,10,000 (five months)
Lock-in: 6 months

PAGE 2 — RENT AND DUE DATE
Clause 2.1 Rent is payable on or before the 5th of each month.
Clause 2.4 Late fee ₹500 per day after the 5th.

PAGE 3 — AUTO ESCALATION
Clause 3.2 On every renewal or continuation beyond 11 months, rent shall automatically escalate by 10% without a fresh negotiation.
Clause 3.3 The 10% increase also applies if the tenant continues to occupy after expiry even while a renewal is being discussed.
A 10% auto-escalation on ₹42,000 is ₹4,200 extra per month, or ₹50,400 per year.

PAGE 4 — SECURITY DEPOSIT
Clause 4.1 Deposit is interest-free.
Clause 4.4 Deposit will be refunded within 30 days of handover, after deductions.

PAGE 5 — PAINTING AND HANDOVER DEDUCTION
Clause 5.3 On vacating, the tenant shall pay one month's rent towards painting and cleaning, deducted from the security deposit, regardless of the actual condition of the flat.
Clause 5.4 Additional damage, if any, will be charged extra.
This is a forfeiture of one month's painting deduction: ₹42,000 taken even if the walls are in good condition.

PAGE 6 — NOTICE PERIOD (ASYMMETRIC)
Clause 6.1 The tenant must give 2 months' written notice or pay 2 months' rent in lieu.
Clause 6.2 The owner may terminate with 1 month's notice.
The notice period is asymmetric: tenant 2 months, landlord 1 month.

PAGE 7 — LOCK-IN
If the tenant vacates during lock-in, rent for the remaining lock-in months is payable, and the painting deduction still applies.

PAGE 8 — MAINTENANCE
Society maintenance ₹4,500 is payable by the tenant. Any increase is borne by the tenant.

PAGE 9 — USE AND GUESTS
No commercial use. Overnight guests beyond 7 days need owner consent.

PAGE 10 — REPAIRS
Minor repairs under ₹1,500 by tenant. Structural repairs by owner.

PAGE 11 — DISPUTE
Courts at Bengaluru. Stamp duty shared.

PAGE 12 — SIGNATURES
Both parties sign. Tenant should not sign until clauses 3.2, 5.3 and 6.1–6.2 are rewritten.

PUSHBACK POINTS
Cap escalation at 5% or make it mutual, replace the automatic one-month painting deduction with actuals, and make notice 1 month for both sides. Hidden yearly cost if the lease continues: ₹50,400 escalation plus ₹42,000 painting deduction risk.
`,
  },
];

export function getSample(id: string | undefined | null): SampleDocument | undefined {
  return SAMPLE_DOCUMENTS.find((item) => item.id === id);
}

export function detectSample(text: string, filename = ""): SampleDocument | undefined {
  const haystack = `${filename}\n${text}`.toLowerCase();
  if (
    haystack.includes("salary account opening kit") ||
    haystack.includes("horizon national bank") ||
    haystack.includes("hnb-sak-2026") ||
    (haystack.includes("demat") && haystack.includes("signature box 8"))
  ) {
    return SAMPLE_DOCUMENTS[0];
  }
  if (
    haystack.includes("suraksha health") ||
    haystack.includes("room rent, boarding and nursing") ||
    haystack.includes("family floater renewal")
  ) {
    return SAMPLE_DOCUMENTS[1];
  }
  if (
    haystack.includes("bengaluru") &&
    (haystack.includes("rental agreement") || haystack.includes("leave-and-licence"))
  ) {
    return SAMPLE_DOCUMENTS[2];
  }
  if (haystack.includes("painting and handover deduction") || haystack.includes("auto escalation")) {
    return SAMPLE_DOCUMENTS[2];
  }
  return undefined;
}
