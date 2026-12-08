/* Research and Document Review simulations for the Accounting Drill Pads CPA drills.
   Load after a drill's main <script> and sim.js, before adapt.js and exam.js:
     <script src="sim.js"></script>
     <script src="tbs.js"></script>
     <script src="adapt.js"></script>
     <script src="exam.js"></script>
   Adds two modes:
     Research    – read a client situation, search a browser of the authoritative literature's
                   structure (FASB Codification, AICPA AU-C sections or the Internal Revenue Code)
                   and enter the citation. Graded to the section.
     Doc review  – a draft memo, report or email with highlighted phrases. Click each one and
                   keep it or pick the replacement, using the exhibits as support.
   Hooks into the drill's own engine (GEN, TOPICS, display, record, the missed list and redo),
   so the drill code doesn't change. Research isn't offered in ISC. */
(function () {
  if (typeof GEN === "undefined" || typeof TOPICS === "undefined" || typeof display !== "function" || typeof record !== "function") return;

  // ---------- helpers ----------
  const rnd = (lo, hi, step = 1) => lo + step * Math.floor(Math.random() * (Math.floor((hi - lo) / step + 1e-9) + 1));
  const pk = a => a[Math.floor(Math.random() * a.length)];
  const shuf = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const R = n => Math.round(n);
  const fmt = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const usd = n => (n < 0 ? "−" : "") + "$" + fmt(Math.abs(R(n)));
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const CO = () => (typeof COS !== "undefined" ? pk(COS) : pk(["Harbor Lane Bikes", "Northgate Tutoring", "Pine Hollow Landscaping"]));
  const PPL = () => (typeof PEOPLE !== "undefined" ? pk(PEOPLE) : pk(["Jordan", "Priya", "Marcus", "Elena", "Tyler", "Aisha"]));
  const tbl = (head, rows) => `<div class="tw"><table class="sim-t"><thead><tr>${head.map((h, i) => `<th${i ? ' style="text-align:right"' : ""}>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr class="${r.tot ? "tot" : ""}">${r.map((c, i) => `<td${i ? ' class="n"' : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const pvA = (r, n) => (1 - Math.pow(1 + r, -n)) / r;
  const pv1 = (r, n) => Math.pow(1 + r, -n);
  const DEL = "[Delete this text]";

  /* =====================================================================
     AUTHORITATIVE LITERATURE (structure and titles only, written for this drill)
     ===================================================================== */
  const SECS = { "05": "Overview and Background", "10": "Objectives", "15": "Scope and Scope Exceptions", "20": "Glossary", "25": "Recognition", "30": "Initial Measurement", "32": "Measurement", "35": "Subsequent Measurement", "40": "Derecognition", "45": "Other Presentation Matters", "50": "Disclosure", "55": "Implementation Guidance and Illustrations", "60": "Relationships", "65": "Transition and Open Effective Date Information" };
  const STD = ["05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55", "60", "65"];
  const SEC_HINT = { "25": "when and whether to record something", "30": "the amount recorded at first", "32": "how amounts are measured (this Topic uses 32 instead of 30/35)", "35": "measurement after the first day", "40": "removing an item from the books", "45": "presentation and classification", "50": "what goes in the notes", "15": "what the guidance covers", "20": "defined terms" };
  // [topic, title, keywords, [[sub, title], ...], optional section list]
  const ASC = [
    ["205", "Presentation of Financial Statements", "discontinued operations component disposal", [["10", "Overall"], ["20", "Discontinued Operations"], ["40", "Going Concern"]]],
    ["210", "Balance Sheet", "current assets liabilities classification offsetting", [["10", "Overall"], ["20", "Offsetting"]]],
    ["220", "Income Statement—Reporting Comprehensive Income", "other comprehensive income oci", [["10", "Overall"]]],
    ["230", "Statement of Cash Flows", "operating investing financing classification direct indirect method", [["10", "Overall"]]],
    ["250", "Accounting Changes and Error Corrections", "change in principle estimate restatement retrospective prior period", [["10", "Overall"]]],
    ["260", "Earnings Per Share", "eps basic diluted treasury stock method if-converted", [["10", "Overall"]]],
    ["270", "Interim Reporting", "quarterly interim periods", [["10", "Overall"]]],
    ["280", "Segment Reporting", "operating segments reportable 10 percent chief operating decision maker", [["10", "Overall"]]],
    ["310", "Receivables", "accounts notes receivable", [["10", "Overall"]]],
    ["320", "Investments—Debt Securities", "held to maturity available for sale trading", [["10", "Overall"]]],
    ["321", "Investments—Equity Securities", "equity securities fair value net income", [["10", "Overall"]]],
    ["323", "Investments—Equity Method and Joint Ventures", "significant influence 20 percent investee", [["10", "Overall"]]],
    ["326", "Financial Instruments—Credit Losses", "cecl expected credit losses allowance", [["20", "Measured at Amortized Cost"], ["30", "Available-for-Sale Debt Securities"]]],
    ["330", "Inventory", "lower of cost and net realizable value lifo fifo", [["10", "Overall"]]],
    ["340", "Other Assets and Deferred Costs", "prepaid contract costs commissions", [["10", "Overall"], ["40", "Contracts with Customers"]]],
    ["350", "Intangibles—Goodwill and Other", "goodwill impairment amortization software", [["10", "Overall"], ["20", "Goodwill"], ["30", "General Intangibles Other Than Goodwill"], ["40", "Internal-Use Software"]]],
    ["360", "Property, Plant, and Equipment", "fixed assets depreciation impairment long-lived held for sale", [["10", "Overall"]]],
    ["410", "Asset Retirement and Environmental Obligations", "aro decommissioning", [["20", "Asset Retirement Obligations"], ["30", "Environmental Obligations"]]],
    ["420", "Exit or Disposal Cost Obligations", "restructuring severance", [["10", "Overall"]]],
    ["450", "Contingencies", "lawsuit litigation probable reasonably possible remote", [["10", "Overall"], ["20", "Loss Contingencies"], ["30", "Gain Contingencies"]]],
    ["460", "Guarantees", "guarantor", [["10", "Overall"]]],
    ["470", "Debt", "bonds notes payable convertible extinguishment refinancing", [["10", "Overall"], ["20", "Debt with Conversion and Other Options"], ["50", "Modifications and Extinguishments"], ["60", "Troubled Debt Restructurings by Debtors"]]],
    ["480", "Distinguishing Liabilities from Equity", "mandatorily redeemable", [["10", "Overall"]]],
    ["505", "Equity", "stock dividends splits treasury stock", [["10", "Overall"], ["20", "Stock Dividends and Stock Splits"], ["30", "Treasury Stock"]]],
    ["606", "Revenue from Contracts with Customers", "revenue five steps performance obligations transaction price variable consideration", [["10", "Overall"]], ["05", "10", "15", "20", "25", "32", "45", "50", "55", "65"]],
    ["715", "Compensation—Retirement Benefits", "pension defined benefit postretirement", [["10", "Overall"], ["30", "Defined Benefit Plans—Pension"], ["60", "Defined Benefit Plans—Other Postretirement"]]],
    ["718", "Compensation—Stock Compensation", "stock options share-based payment awards", [["10", "Overall"]]],
    ["730", "Research and Development", "r&d costs", [["10", "Overall"]]],
    ["740", "Income Taxes", "deferred tax valuation allowance uncertain tax positions", [["10", "Overall"], ["270", "Interim Reporting"]]],
    ["805", "Business Combinations", "acquisition acquirer purchase price bargain purchase", [["10", "Overall"], ["20", "Identifiable Assets and Liabilities, and Any Noncontrolling Interest"], ["30", "Goodwill or Gain from Bargain Purchase, Including Consideration Transferred"]]],
    ["810", "Consolidation", "subsidiary noncontrolling interest variable interest entity control", [["10", "Overall"]]],
    ["815", "Derivatives and Hedging", "derivative hedge swap forward option", [["10", "Overall"], ["20", "Hedging—General"]]],
    ["820", "Fair Value Measurement", "fair value hierarchy level 1 2 3 valuation techniques", [["10", "Overall"]]],
    ["830", "Foreign Currency Matters", "exchange rate translation remeasurement functional currency", [["10", "Overall"], ["20", "Foreign Currency Transactions"], ["30", "Translation of Financial Statements"]]],
    ["835", "Interest", "capitalized interest imputed interest", [["10", "Overall"], ["20", "Capitalization of Interest"], ["30", "Imputation of Interest"]]],
    ["842", "Leases", "lessee lessor right-of-use finance operating", [["10", "Overall"], ["20", "Lessee"], ["30", "Lessor"]]],
    ["850", "Related Party Disclosures", "related parties transactions affiliates", [["10", "Overall"]]],
    ["855", "Subsequent Events", "after balance sheet date recognized nonrecognized", [["10", "Overall"]]]
  ];
  const AUC = [
    ["200", "Overall Objectives of the Independent Auditor", "reasonable assurance professional skepticism"], ["210", "Terms of Engagement", "engagement letter acceptance preconditions"],
    ["220", "Quality Management for an Engagement", "engagement partner quality"], ["230", "Audit Documentation", "workpapers retention assembly"],
    ["240", "Consideration of Fraud in a Financial Statement Audit", "fraud brainstorming misappropriation fraudulent reporting"], ["250", "Consideration of Laws and Regulations", "noncompliance illegal acts"],
    ["260", "The Auditor's Communication With Those Charged With Governance", "audit committee board communication"], ["265", "Communicating Internal Control Related Matters", "significant deficiency material weakness"],
    ["300", "Planning an Audit", "audit strategy plan"], ["315", "Understanding the Entity and Its Environment and Assessing the Risks of Material Misstatement", "risk assessment understanding internal control"],
    ["320", "Materiality in Planning and Performing an Audit", "materiality performance materiality benchmark"], ["330", "Performing Audit Procedures in Response to Assessed Risks", "further procedures tests of controls substantive"],
    ["402", "Audit Considerations Relating to an Entity Using a Service Organization", "soc 1 service organization user auditor"], ["450", "Evaluation of Misstatements Identified During the Audit", "uncorrected misstatements accumulate"],
    ["500", "Audit Evidence", "sufficient appropriate evidence reliability"], ["501", "Audit Evidence—Specific Considerations for Selected Items", "inventory observation litigation claims lawyer segment"],
    ["505", "External Confirmations", "confirmation positive negative nonresponse"], ["510", "Opening Balances—Initial Audit Engagements", "first year predecessor opening balances"],
    ["520", "Analytical Procedures", "analytics expectation final review"], ["530", "Audit Sampling", "sample size statistical nonstatistical"],
    ["540", "Auditing Accounting Estimates and Related Disclosures", "estimates fair value allowance"], ["550", "Related Parties", "related party transactions"],
    ["560", "Subsequent Events and Subsequently Discovered Facts", "after year end type 1 type 2"], ["570", "The Auditor's Consideration of an Entity's Ability to Continue as a Going Concern", "substantial doubt going concern"],
    ["580", "Written Representations", "management representation letter"], ["600", "Special Considerations—Audits of Group Financial Statements", "group component auditor"],
    ["610", "Using the Work of Internal Auditors", "internal audit function"], ["620", "Using the Work of an Auditor's Specialist", "specialist expert valuation actuary"],
    ["700", "Forming an Opinion and Reporting on Financial Statements", "auditor's report unmodified opinion"], ["701", "Communicating Key Audit Matters in the Independent Auditor's Report", "key audit matters"],
    ["705", "Modifications to the Opinion in the Independent Auditor's Report", "qualified adverse disclaimer"], ["706", "Emphasis-of-Matter Paragraphs and Other-Matter Paragraphs", "emphasis of matter other matter"],
    ["708", "Consistency of Financial Statements", "change in accounting principle comparability"], ["720", "The Auditor's Responsibilities Relating to Other Information", "annual report other information"],
    ["800", "Audits of Financial Statements Prepared in Accordance With Special Purpose Frameworks", "cash basis tax basis regulatory"], ["805", "Audits of Single Financial Statements and Specific Elements, Accounts, or Items", "single statement element account"],
    ["930", "Interim Financial Information", "review interim quarterly"], ["935", "Compliance Audits", "government programs compliance"]
  ];
  const IRC = [
    ["2", "Definitions (surviving spouse, head of household)", "filing status"], ["21", "Child and dependent care expenses credit", "daycare credit"], ["24", "Child tax credit", "children credit"],
    ["25A", "American Opportunity and Lifetime Learning credits", "education tuition credit"], ["32", "Earned income credit", "eitc"], ["55", "Alternative minimum tax", "amt"],
    ["61", "Gross income defined", "income all sources"], ["62", "Adjusted gross income defined", "above the line deductions"], ["63", "Taxable income defined", "standard deduction"],
    ["101", "Certain death benefits", "life insurance proceeds"], ["102", "Gifts and inheritances", "gift bequest exclusion"], ["104", "Compensation for injuries or sickness", "damages physical injury"],
    ["108", "Income from discharge of indebtedness", "cancellation of debt insolvency"], ["121", "Exclusion of gain from sale of principal residence", "home house sale"],
    ["151", "Allowance of deductions for personal exemptions", "exemption"], ["152", "Dependent defined", "qualifying child relative"], ["162", "Trade or business expenses", "ordinary necessary business"],
    ["163", "Interest", "mortgage interest investment interest"], ["164", "Taxes", "state local property tax salt"], ["165", "Losses", "casualty theft loss"], ["166", "Bad debts", "worthless debt"],
    ["167", "Depreciation", "wear and tear"], ["168", "Accelerated cost recovery system", "macrs bonus depreciation"], ["170", "Charitable, etc., contributions and gifts", "donation charity"],
    ["172", "Net operating loss deduction", "nol carryforward"], ["179", "Election to expense certain depreciable business assets", "expensing equipment"],
    ["199A", "Qualified business income", "qbi pass-through deduction 20 percent"], ["213", "Medical, dental, etc., expenses", "doctor hospital"], ["243", "Dividends received by corporations", "dividends received deduction drd"],
    ["262", "Personal, living, and family expenses", "nondeductible personal"], ["267", "Losses, expenses, and interest with respect to transactions between related taxpayers", "related party family"],
    ["274", "Disallowance of certain entertainment, etc., expenses", "meals entertainment"], ["280A", "Disallowance of certain expenses in connection with business use of home", "home office"],
    ["301", "Distributions of property", "corporate distribution shareholder"], ["316", "Dividend defined", "earnings and profits e&p"], ["331", "Gain or loss to shareholders in corporate liquidations", "liquidation shareholder"],
    ["332", "Complete liquidations of subsidiaries", "parent subsidiary liquidation"], ["336", "Gain or loss recognized on property distributed in complete liquidation", "liquidating corporation"],
    ["351", "Transfer to corporation controlled by transferor", "incorporation 80 percent control"], ["368", "Definitions relating to corporate reorganizations", "merger reorganization"],
    ["453", "Installment method", "installment sale"], ["465", "Deductions limited to amount at risk", "at-risk"], ["469", "Passive activity losses and credits limited", "passive rental"],
    ["529", "Qualified tuition programs", "college savings plan"], ["531", "Imposition of accumulated earnings tax", "accumulated earnings"], ["541", "Imposition of personal holding company tax", "phc"],
    ["704", "Partner's distributive share", "allocations substantial economic effect"], ["705", "Determination of basis of partner's interest", "outside basis"], ["707", "Transactions between partner and partnership", "guaranteed payments"],
    ["721", "Nonrecognition of gain or loss on contribution", "partnership contribution"], ["731", "Extent of recognition of gain or loss on distribution", "partnership distribution"],
    ["752", "Treatment of certain liabilities", "partnership liabilities share"], ["1001", "Determination of amount of and recognition of gain or loss", "amount realized adjusted basis"],
    ["1012", "Basis of property—cost", "cost basis"], ["1014", "Basis of property acquired from a decedent", "inherited stepped-up"], ["1015", "Basis of property acquired by gifts and transfers in trust", "gift basis carryover"],
    ["1031", "Exchange of real property held for productive use or investment", "like-kind exchange"], ["1033", "Involuntary conversions", "condemnation casualty replacement"],
    ["1091", "Loss from wash sales of stock or securities", "wash sale repurchase"], ["1202", "Partial exclusion for gain from certain small business stock", "qsbs"],
    ["1211", "Limitation on capital losses", "capital loss 3000"], ["1212", "Capital loss carrybacks and carryovers", "carryover capital loss"], ["1221", "Capital asset defined", "capital asset"],
    ["1231", "Property used in the trade or business and involuntary conversions", "section 1231"], ["1245", "Gain from dispositions of certain depreciable property", "depreciation recapture personal property"],
    ["1250", "Gain from dispositions of certain depreciable realty", "real property recapture"], ["1361", "S corporation defined", "s corp eligibility shareholders"],
    ["1362", "Election; revocation; termination", "s election"], ["1366", "Pass-thru of items to shareholders", "s corporation income loss"], ["1367", "Adjustments to basis of stock of shareholders, etc.", "s corp basis"],
    ["1368", "Distributions", "s corporation distributions aaa"], ["1374", "Tax imposed on certain built-in gains", "built-in gains"], ["1401", "Rate of tax", "self-employment tax"],
    ["1411", "Imposition of tax", "net investment income tax niit"], ["2010", "Unified credit against estate tax", "estate exclusion"], ["2033", "Property in which the decedent had an interest", "gross estate"],
    ["2055", "Transfers for public, charitable, and religious uses", "estate charitable deduction"], ["2056", "Bequests, etc., to surviving spouse", "estate marital deduction"],
    ["2503", "Taxable gifts", "annual exclusion present interest"], ["2513", "Gift by husband or wife to third party", "gift splitting"], ["2523", "Gift to spouse", "gift marital deduction"],
    ["2601", "Tax imposed", "generation-skipping transfer gst"], ["6501", "Limitations on assessment and collection", "statute of limitations three years"],
    ["6662", "Imposition of accuracy-related penalty on underpayments", "negligence substantial understatement penalty"], ["6694", "Understatement of taxpayer's liability by tax return preparer", "preparer penalty"]
  ];

  /* ---------- research questions: [scenario, answer, why] ---------- */
  // FASB answers are Topic-Subtopic-Section
  const R_FAR = [
    [c => `${c} signed a 5-year equipment lease. The controller asks where the guidance is for how a lessee initially measures the lease liability.`, "842-20-30", "Leases (842) → Lessee (20) → Initial Measurement (30)."],
    [c => `${c} has a finance lease. Find the guidance on how the lessee amortizes the right-of-use asset after commencement.`, "842-20-35", "Lessee (842-20) → Subsequent Measurement (35)."],
    [c => `${c} needs to decide whether a new lease is a finance lease or an operating lease. Find the classification criteria that apply to both lessees and lessors.`, "842-10-25", "Criteria that apply to both lessees and lessors are in Overall (842-10), Recognition (25)."],
    [c => `${c} is being sued, and its lawyers say a loss is probable. When should a loss be accrued?`, "450-20-25", "Contingencies (450) → Loss Contingencies (20) → Recognition (25)."],
    [c => `${c} faces a lawsuit where a loss is only reasonably possible. Find what must be disclosed in the notes.`, "450-20-50", "Loss Contingencies (450-20) → Disclosure (50)."],
    [c => `${c} expects to win a lawsuit against a competitor. Find the guidance on whether the expected gain can be recorded before it's realized.`, "450-30-25", "Gain Contingencies (450-30) → Recognition (25)."],
    [c => `${c} must test goodwill for impairment this year. Find the guidance on the impairment test.`, "350-20-35", "Goodwill (350-20) → Subsequent Measurement (35). Impairment testing happens after initial recognition."],
    [c => `${c} bought a customer list it will use for 6 years. Find the guidance on amortizing it.`, "350-30-35", "General Intangibles Other Than Goodwill (350-30) → Subsequent Measurement (35)."],
    [c => `${c} is building software for its own internal use. Which development costs can be capitalized?`, "350-40-25", "Internal-Use Software (350-40) → Recognition (25) says which stage's costs get capitalized."],
    [c => `${c}'s contract includes a performance bonus. Find the guidance on estimating variable consideration in the transaction price.`, "606-10-32", "Revenue (606-10) uses section 32, Measurement, for the transaction price. There's no 30 or 35 in this Topic."],
    [c => `${c} needs to decide whether it transfers control over time or at a point in time.`, "606-10-25", "Revenue (606-10) → Recognition (25) covers when performance obligations are satisfied."],
    [c => `${c} must disaggregate revenue in its notes. Find the revenue disclosure requirements.`, "606-10-50", "Revenue (606-10) → Disclosure (50)."],
    [c => `${c}'s inventory has fallen in value. Find the guidance on measuring inventory at the lower of cost and net realizable value.`, "330-10-35", "Inventory (330-10) → Subsequent Measurement (35)."],
    [c => `${c} switched inventory methods and must apply the change retrospectively. Find the guidance on how to present the change.`, "250-10-45", "Accounting Changes (250-10) → Other Presentation Matters (45) covers retrospective application."],
    [c => `${c} found an error in last year's statements. Find what must be disclosed about the restatement.`, "250-10-50", "Accounting Changes and Error Corrections (250-10) → Disclosure (50)."],
    [c => `${c} has convertible bonds outstanding. Find the guidance on computing diluted EPS.`, "260-10-45", "EPS (260-10) → Other Presentation Matters (45), where the computation guidance sits."],
    [c => `${c}'s controller wants to know how to classify interest paid on the statement of cash flows.`, "230-10-45", "Cash Flows (230-10) → Other Presentation Matters (45) has the classification guidance."],
    [c => `A major customer of ${c} went bankrupt two weeks after year-end. Find the guidance on which subsequent events are recognized in the statements.`, "855-10-25", "Subsequent Events (855-10) → Recognition (25)."],
    [c => `${c} has a deferred tax asset and isn't sure it will have enough future taxable income. Find the guidance on measuring a valuation allowance.`, "740-10-30", "Income Taxes (740-10) → Initial Measurement (30) includes the valuation allowance."],
    [c => `${c} took an aggressive position on its tax return. Find the more-likely-than-not threshold for recognizing an uncertain tax position.`, "740-10-25", "Income Taxes (740-10) → Recognition (25)."],
    [c => `${c} is building its own warehouse with borrowed money. How is the amount of interest to capitalize determined?`, "835-20-30", "Interest (835) → Capitalization of Interest (20) → Initial Measurement (30)."],
    [c => `${c} must remove an oil platform when its lease ends. Find the guidance on initially measuring the asset retirement obligation.`, "410-20-30", "Asset Retirement Obligations (410-20) → Initial Measurement (30)."],
    [c => `${c}'s factory equipment may be impaired. Find the recoverability test for long-lived assets held and used.`, "360-10-35", "PP&E (360-10) → Subsequent Measurement (35)."],
    [c => `${c} sponsors a defined benefit pension plan. Find the components of net periodic pension cost.`, "715-30-35", "Defined Benefit Plans—Pension (715-30) → Subsequent Measurement (35)."],
    [c => `${c} granted stock options to executives. Find the guidance on measuring the awards at grant-date fair value.`, "718-10-30", "Stock Compensation (718-10) → Initial Measurement (30)."],
    [c => `${c} spent heavily on research for a new product. Find the guidance on whether R&D costs are expensed.`, "730-10-25", "Research and Development (730-10) → Recognition (25)."],
    [c => `${c} retired its bonds early. Find the guidance on recognizing the gain or loss on extinguishment.`, "470-50-40", "Debt (470) → Modifications and Extinguishments (50) → Derecognition (40)."],
    [c => `${c} owns 30% of an investee. Find the guidance on recording its share of the investee's earnings after acquisition.`, "323-10-35", "Equity Method (323-10) → Subsequent Measurement (35)."],
    [c => `${c} must estimate expected credit losses on its trade receivables. Find the measurement guidance.`, "326-20-30", "Credit Losses (326) → Measured at Amortized Cost (20) → Initial Measurement (30)."],
    [c => `${c} leases its office from the CEO's family. Find the related party disclosure requirements.`, "850-10-50", "Related Party Disclosures (850-10) → Disclosure (50)."],
    [c => `${c} sold a whole division. Find how discontinued operations are presented on the income statement.`, "205-20-45", "Presentation of FS (205) → Discontinued Operations (20) → Other Presentation Matters (45)."]
  ];
  const R_BAR = [
    [c => `${c} acquired a competitor. Find the guidance on measuring the identifiable assets acquired at the acquisition date.`, "805-20-30", "Business Combinations (805) → Identifiable Assets and Liabilities (20) → Initial Measurement (30)."],
    [c => `${c} paid less than the fair value of the net assets it acquired. Find the guidance on recognizing a bargain purchase gain.`, "805-30-25", "Goodwill or Gain from Bargain Purchase (805-30) → Recognition (25)."],
    [c => `${c} paid legal and advisory fees for an acquisition. Find the guidance on how acquisition-related costs are accounted for.`, "805-10-25", "Business Combinations Overall (805-10) → Recognition (25) says acquisition-related costs are expensed."],
    [c => `${c} has six operating segments. Find the quantitative thresholds for deciding which segments are reportable.`, "280-10-50", "Segment Reporting (280-10) → Disclosure (50) holds the 10% tests."],
    [c => `${c} entered into an interest rate swap. Find the guidance on measuring the derivative after it's first recorded.`, "815-10-35", "Derivatives (815-10) → Subsequent Measurement (35)."],
    [c => `${c} bought inventory from a supplier in euros, payable in 60 days. Find the guidance on gains and losses from the exchange rate change.`, "830-20-35", "Foreign Currency Transactions (830-20) → Subsequent Measurement (35)."],
    [c => `${c} owns 80% of a subsidiary. Find where the noncontrolling interest is presented in consolidated equity.`, "810-10-45", "Consolidation (810-10) → Other Presentation Matters (45)."],
    [c => `${c} translates a foreign subsidiary's statements into dollars. Find how translation adjustments are presented.`, "830-30-45", "Translation of Financial Statements (830-30) → Other Presentation Matters (45)."],
    [c => `${c} needs to pick a valuation technique for a Level 3 asset. Find the fair value measurement guidance on valuation techniques.`, "820-10-35", "Fair Value Measurement (820-10) → Subsequent Measurement (35) holds the measurement framework."],
    [c => `${c} must disclose its fair value measurements by hierarchy level.`, "820-10-50", "Fair Value Measurement (820-10) → Disclosure (50)."]
  ];
  // AU-C answers are the section number
  const R_AUD = [
    [c => `Several of ${c}'s customers didn't reply to positive receivable confirmations. Find the guidance on nonresponses.`, "505", "AU-C 505, External Confirmations."],
    [c => `${c} has a large loan coming due that it can't currently repay. Find the guidance on evaluating substantial doubt.`, "570", "AU-C 570, the auditor's consideration of going concern."],
    [c => `The senior on the ${c} audit must set performance materiality. Find the guidance.`, "320", "AU-C 320, Materiality in Planning and Performing an Audit."],
    [c => `The ${c} team found misstatements management won't correct. Find the guidance on evaluating uncorrected misstatements.`, "450", "AU-C 450, Evaluation of Misstatements Identified During the Audit."],
    [c => `The ${c} engagement team needs to hold its fraud brainstorming session. Find the guidance.`, "240", "AU-C 240, Consideration of Fraud."],
    [c => `In final review, the ${c} manager wants to use analytics to check the statements make sense overall.`, "520", "AU-C 520, Analytical Procedures."],
    [c => `The ${c} team must decide on a sample size for testing disbursements.`, "530", "AU-C 530, Audit Sampling."],
    [c => `${c} has a complex warranty reserve. Find the guidance on auditing accounting estimates.`, "540", "AU-C 540, Auditing Accounting Estimates."],
    [c => `${c} buys supplies from a company owned by the CFO's spouse. Find the guidance for related party transactions.`, "550", "AU-C 550, Related Parties."],
    [c => `After issuing ${c}'s report, the auditor learns of a fact that existed at the report date. Find the guidance.`, "560", "AU-C 560, Subsequent Events and Subsequently Discovered Facts."],
    [c => `${c}'s CFO refuses to sign the representation letter. Find the guidance on written representations.`, "580", "AU-C 580, Written Representations."],
    [c => `The ${c} team wants to use work done by the client's internal audit department.`, "610", "AU-C 610, Using the Work of Internal Auditors."],
    [c => `The ${c} team hires an outside valuation expert to help audit goodwill.`, "620", "AU-C 620, Using the Work of an Auditor's Specialist."],
    [c => `The ${c} audit found a material weakness in internal control. Find the guidance on communicating it in writing.`, "265", "AU-C 265, Communicating Internal Control Related Matters."],
    [c => `This is the firm's first year auditing ${c}. Find the guidance on auditing opening balances.`, "510", "AU-C 510, Opening Balances—Initial Audit Engagements."],
    [c => `The ${c} auditor plans to issue a qualified opinion. Find the guidance on modified opinions.`, "705", "AU-C 705, Modifications to the Opinion."],
    [c => `The ${c} auditor wants to highlight a major disclosed uncertainty without modifying the opinion.`, "706", "AU-C 706, Emphasis-of-Matter and Other-Matter Paragraphs."],
    [c => `The ${c} team must observe the inventory count and send a letter to the client's lawyers.`, "501", "AU-C 501, Specific Considerations for Selected Items (inventory, litigation)."],
    [c => `The ${c} partner asks how long the audit documentation must be kept.`, "230", "AU-C 230, Audit Documentation."],
    [c => `${c} uses a payroll service company, and the auditor needs to understand its controls.`, "402", "AU-C 402, Entity Using a Service Organization."],
    [c => `${c} prepares its statements on the cash basis. Find the guidance for special purpose frameworks.`, "800", "AU-C 800, Special Purpose Frameworks."],
    [c => `${c}'s annual report includes a CEO letter with financial figures. Find the auditor's responsibilities for that other information.`, "720", "AU-C 720, Other Information."],
    [c => `The ${c} team will audit a group with three foreign subsidiaries audited by other firms.`, "600", "AU-C 600, Audits of Group Financial Statements."],
    [c => `${c} changed accounting principles this year. Find the guidance on evaluating consistency.`, "708", "AU-C 708, Consistency of Financial Statements."]
  ];
  // IRC answers are the section number
  const R_REG = [
    [p => `${p} sold the house they lived in for 6 years at a large gain. Find the exclusion.`, "121", "§121, exclusion of gain from sale of principal residence."],
    [p => `${p} inherited stock from an aunt. Find the rule that excludes inheritances from income.`, "102", "§102, gifts and inheritances."],
    [p => `${p} inherited stock from an aunt and wants to know the basis.`, "1014", "§1014, basis of property acquired from a decedent (generally fair value at death)."],
    [p => `${p} received stock as a gift and later sold it. Find the basis rule.`, "1015", "§1015, basis of property acquired by gift."],
    [p => `${p} exchanged a rental building for farmland. Find the nonrecognition rule.`, "1031", "§1031, like-kind exchanges of real property."],
    [p => `${p}'s building was condemned and the proceeds were reinvested. Find the deferral rule.`, "1033", "§1033, involuntary conversions."],
    [p => `${p} sold stock at a loss and bought it back 10 days later.`, "1091", "§1091, wash sales."],
    [p => `${p} has a net capital loss of $9,000 this year. Find the annual limit on deducting it.`, "1211", "§1211, limitation on capital losses."],
    [p => `${p} had a credit card balance forgiven while insolvent.`, "108", "§108, income from discharge of indebtedness."],
    [p => `${p} received a settlement for a physical injury in a car accident.`, "104", "§104, compensation for injuries or sickness."],
    [p => `${p} runs a business from a room in the house. Find the limits on home office deductions.`, "280A", "§280A, business use of home."],
    [p => `${p} wants to deduct the full cost of new business equipment in the year it's bought.`, "179", "§179, election to expense depreciable business assets."],
    [p => `${p} donated appreciated stock to a public charity.`, "170", "§170, charitable contributions."],
    [p => `${p} had large unreimbursed medical bills.`, "213", "§213, medical expenses."],
    [p => `${p} sold stock to a sibling at a loss. Find the rule that disallows the loss.`, "267", "§267, transactions between related taxpayers."],
    [p => `${p} has losses from a rental property and no other passive income.`, "469", "§469, passive activity losses."],
    [p => `${p} sold land and will receive payments over 5 years.`, "453", "§453, installment method."],
    [p => `${p} sold business equipment for more than its depreciated basis. Find the recapture rule.`, "1245", "§1245, recapture on depreciable personal property."],
    [p => `${p} wants to know whether a 19-year-old full-time student can be claimed as a dependent.`, "152", "§152, dependent defined."],
    [p => `${p} is paying the first year of a child's college tuition. Find the credit.`, "25A", "§25A, American Opportunity and Lifetime Learning credits."],
    [p => `${p} filed a return 2 years ago. How long does the IRS generally have to assess more tax?`, "6501", "§6501, limitations on assessment."],
    [p => `${p}'s return substantially understated tax. Find the accuracy-related penalty.`, "6662", "§6662, accuracy-related penalty."],
    [p => `A preparer took an unreasonable position on ${p}'s return. Find the preparer penalty.`, "6694", "§6694, understatement by tax return preparer."],
    [p => `${p} owns a sole proprietorship and asks about the 20% pass-through deduction.`, "199A", "§199A, qualified business income."]
  ];
  const R_TCP = [
    [p => `${p} will transfer property to a new corporation for 100% of its stock. Find the nonrecognition rule.`, "351", "§351, transfer to a controlled corporation."],
    [p => `${p} received a corporate distribution and wants to know if it's a dividend.`, "316", "§316, dividend defined (out of earnings and profits)."],
    [p => `${p} contributed appreciated land to a partnership.`, "721", "§721, nonrecognition on contribution to a partnership."],
    [p => `${p} received a cash distribution from a partnership larger than their basis.`, "731", "§731, gain on partnership distributions."],
    [p => `${p}'s partnership allocates all depreciation to one partner. Find the rules on allocations.`, "704", "§704, partner's distributive share."],
    [p => `${p} wants to compute their basis in a partnership interest.`, "705", "§705, basis of partner's interest."],
    [p => `${p}'s partnership took out a bank loan. Find how partners' shares of liabilities are treated.`, "752", "§752, partnership liabilities."],
    [p => `${p} receives fixed monthly payments from the partnership for services.`, "707", "§707, transactions between partner and partnership (guaranteed payments)."],
    [p => `${p}'s corporation wants to elect S status. Find the eligibility requirements.`, "1361", "§1361, S corporation defined."],
    [p => `${p} wants to know how S corporation income and losses pass through.`, "1366", "§1366, pass-thru to shareholders."],
    [p => `${p} needs to adjust stock basis in an S corporation for this year's loss.`, "1367", "§1367, adjustments to S shareholder basis."],
    [p => `${p}'s former C corporation became an S corporation and sold appreciated assets.`, "1374", "§1374, built-in gains tax."],
    [p => `${p} gave $50,000 to a niece. Find the annual exclusion.`, "2503", "§2503, taxable gifts and the annual exclusion."],
    [p => `${p} and spouse want to treat a gift as made half by each.`, "2513", "§2513, gift splitting."],
    [p => `${p} left the entire estate to the surviving spouse.`, "2056", "§2056, estate marital deduction."],
    [p => `${p}'s estate is large. Find the unified credit against estate tax.`, "2010", "§2010, unified credit."],
    [p => `${p} put money in a trust for grandchildren. Find the generation-skipping transfer tax.`, "2601", "§2601, GST tax imposed."],
    [p => `${p}'s corporation received dividends from another company. Find the corporate deduction.`, "243", "§243, dividends received deduction."],
    [p => `${p}'s corporation had a net operating loss.`, "172", "§172, net operating loss deduction."],
    [p => `${p}'s corporation is keeping profits instead of paying dividends.`, "531", "§531, accumulated earnings tax."],
    [p => `${p}'s company is merging into another corporation for stock.`, "368", "§368, corporate reorganizations."],
    [p => `${p} received property in a complete corporate liquidation.`, "331", "§331, shareholder gain or loss in liquidation."]
  ];

  /* =====================================================================
     DOCUMENT REVIEW SIMULATIONS
     ===================================================================== */
  // ed(original, [alternatives], correct text, why)
  const ed = (orig, alts, ans, why) => ({ e: 1, orig, opts: [orig, ...shuf(alts.filter(a => a !== orig))], ans, why });
  // D`...${ed(...)}...` → list of HTML strings and edits
  const D = (s, ...v) => { const out = []; s.forEach((t, i) => { out.push(t); if (i < v.length) out.push(v[i]); }); return out; };
  const drs = (label, q, ex, doc, w) => ({ kind: "drs", label, q, ex, doc, w, ans: `<ol class="sim-ans">${doc.filter(x => x && x.e).map(x => `<li>“${x.orig}” → <b>${x.ans === x.orig ? "keep as is" : x.ans}</b></li>`).join("")}</ol>` });

  const YR = 2026, NX = 2027;
  function audReport() {
    const c = CO(), note = rnd(2, 9), ev = rnd(3, 12), dl = ev + rnd(4, 9);
    return drs("Auditor's report",
      `You're reviewing a staff accountant's draft of the auditor's report for ${c}, a private company. Use the engagement facts in the exhibit.`,
      [{ t: "Engagement facts", h: `<ul><li>${c} is not an issuer (private company).</li><li>Year-end: December 31, ${YR}.</li><li>The team concluded there is substantial doubt about ${c}'s ability to continue as a going concern. Note ${note} discloses it adequately.</li><li>No other issues. The team will issue an unmodified opinion.</li><li>Sufficient appropriate evidence was obtained, and management signed the representation letter, on March ${ev}, ${NX}.</li><li>The report will be delivered to the client on March ${dl}, ${NX}.</li></ul>` }],
      D`<h4 class="dr-hd">Independent Auditor's Report</h4><p><b>${ed("Qualified Opinion", ["Opinion", "Adverse Opinion"], "Opinion", "With no misstatement or scope problem, the opinion is unmodified, so the heading is simply “Opinion.”")}</b></p>
      <p>We have audited the financial statements of ${c}, which comprise the balance sheet as of December 31, ${YR}, and the related statements of income, changes in equity, and cash flows for the year then ended, and the related notes. In our opinion, the accompanying financial statements ${ed("present fairly, in all material respects,", ["present accurately, in all respects,", "present fairly, in all respects,"], "present fairly, in all material respects,", "The standard wording is “present fairly, in all material respects.” Audits don't promise accuracy in all respects.")} the financial position of ${c} in accordance with accounting principles generally accepted in the United States of America.</p>
      <p><b>Basis for Opinion</b><br>We conducted our audit ${ed("in accordance with the standards of the Public Company Accounting Oversight Board (United States)", ["in accordance with auditing standards generally accepted in the United States of America (GAAS)"], "in accordance with auditing standards generally accepted in the United States of America (GAAS)", `${c} is private, so the audit follows GAAS (AICPA), not PCAOB standards.`)}.</p>
      <p><b>${ed("Emphasis of Matter", ["Substantial Doubt About the Company's Ability to Continue as a Going Concern", "Other Matter"], "Substantial Doubt About the Company's Ability to Continue as a Going Concern", "AU-C 570 requires a separate section with this going concern heading, not an emphasis-of-matter paragraph.")}</b><br>As discussed in Note ${note}, the Company has suffered recurring losses that raise substantial doubt about its ability to continue as a going concern. ${ed("Our opinion is not modified with respect to this matter.", ["Because of this matter, we express a qualified opinion.", DEL], "Our opinion is not modified with respect to this matter.", "Adequately disclosed going concern doubt doesn't modify the opinion, and the report must say so.")}</p>
      <p><b>Responsibilities of Management for the Financial Statements</b><br>${ed("We are responsible for the preparation and fair presentation of the financial statements", ["Management is responsible for the preparation and fair presentation of the financial statements"], "Management is responsible for the preparation and fair presentation of the financial statements", "Management prepares the statements. The auditor's responsibility is to express an opinion on them.")} in accordance with accounting principles generally accepted in the United States of America.</p>
      <p><b>Auditor's Responsibilities for the Audit of the Financial Statements</b><br>Our objectives are to obtain ${ed("absolute assurance", ["reasonable assurance", "limited assurance"], "reasonable assurance", "An audit gives reasonable assurance, a high but not absolute level. Limited assurance is what a review gives.")} about whether the financial statements as a whole are free from material misstatement, whether due to fraud or error.</p>
      <p>${ed(`March ${dl}, ${NX}`, [`December 31, ${YR}`, `March ${ev}, ${NX}`], `March ${ev}, ${NX}`, "The report is dated no earlier than the date sufficient appropriate evidence was obtained. That's also the date of the representation letter, not the delivery date.")}</p>`,
      "Check each phrase against the facts: private company (GAAS), unmodified opinion, a going concern section, and the date evidence was completed.");
  }
  function audPlan() {
    const c = CO(), pti = rnd(800, 4000, 20) * 1000, rev = pti * rnd(8, 15), om = pti * 0.05, pm = om * 0.75, n = rnd(30, 60), big = rnd(3, 5), share = rnd(72, 88);
    return drs("Planning memo",
      `Review the senior's draft planning memo for the ${c} audit. Use the firm policy and client data in the exhibits.`,
      [{ t: "Firm policy", h: `<ul><li>Overall materiality: 5% of pretax income.</li><li>Performance materiality: 75% of overall materiality.</li></ul>` },
       { t: "Client data", h: tbl(["Item", "Amount"], [["Pretax income", usd(pti)], ["Revenue", usd(rev)], ["Customer accounts in A/R", n], [`Share of A/R held by the ${big} largest customers`, share + "%"], ["Inventory risk of material misstatement", "High"]]) }],
      D`<h4 class="dr-hd">Planning Memo: ${c}, year ended December 31, ${YR}</h4>
      <p><b>Materiality.</b> Overall materiality is ${ed(usd(rev * 0.05), [usd(om), usd(rev * 0.01)], usd(om), `5% × ${usd(pti)} pretax income = ${usd(om)}. The policy uses pretax income, not revenue.`)}. Performance materiality is ${ed(usd(om), [usd(pm), usd(om * 1.25)], usd(pm), `75% × ${usd(om)} = ${usd(pm)}. Performance materiality is set below overall materiality.`)}.</p>
      <p><b>Receivables.</b> Because a few customers hold most of the balance, we will send ${ed("negative confirmations", ["positive confirmations"], "positive confirmations", "Negative confirmations suit many small, similar balances with low risk. A few large balances call for positive confirmations.")}. If a customer doesn't respond to a positive confirmation, we will ${ed("treat the balance as confirmed", ["perform alternative procedures, such as examining subsequent cash receipts"], "perform alternative procedures, such as examining subsequent cash receipts", "A nonresponse gives no evidence. The auditor performs alternative procedures.")}.</p>
      <p><b>Revenue.</b> To test the occurrence of recorded sales, we will ${ed("trace shipping documents to the sales journal", ["vouch entries in the sales journal to shipping documents"], "vouch entries in the sales journal to shipping documents", "Occurrence is tested by starting from the recorded entry and going back to evidence (vouching). Tracing tests completeness.")}.</p>
      <p><b>Inventory.</b> Because the risk of material misstatement is high, acceptable detection risk is ${ed("high", ["low"], "low", "Higher risk of material misstatement means lower acceptable detection risk.")}, so we will ${ed("reduce our substantive testing", ["increase our substantive testing and perform it at year-end"], "increase our substantive testing and perform it at year-end", "Low detection risk requires more substantive work, done closer to year-end.")}.</p>`,
      "Recompute the materiality amounts from the policy, then check each procedure against the risk it's meant to address.");
  }
  function farContingency() {
    const c = CO(), lo = rnd(200, 600, 10) * 1000, hi = lo + rnd(200, 800, 10) * 1000, mid = (lo + hi) / 2, z = rnd(100, 500, 10) * 1000, g = rnd(150, 900, 10) * 1000;
    return drs("Contingencies memo",
      `Review the draft memo on ${c}'s legal matters at December 31, ${YR}. Use the lawyer's summary in the exhibit.`,
      [{ t: "Legal letter summary", h: tbl(["Matter", "Likelihood", "Estimate"], [["Suit A: product liability (against the company)", "Probable loss", `${usd(lo)} to ${usd(hi)}; no amount in the range is a better estimate`], ["Suit B: contract dispute (against the company)", "Reasonably possible loss", usd(z)], ["Suit C: patent claim (filed by the company)", "Probable gain", usd(g)]]) }],
      D`<h4 class="dr-hd">Memo: Contingencies, ${c}</h4>
      <p><b>Suit A.</b> Because a loss is probable and can be reasonably estimated, we ${ed("will disclose the loss but not accrue it", ["will accrue a loss"], "will accrue a loss", "Probable and reasonably estimable means accrue (ASC 450-20-25).")} of ${ed(usd(mid), [usd(lo), usd(hi)], usd(lo), "When no amount in the range is a better estimate than any other, accrue the minimum of the range.")}. We will also disclose ${ed("nothing further", [`the nature of the suit and the reasonably possible additional loss of up to ${usd(hi - lo)}`], `the nature of the suit and the reasonably possible additional loss of up to ${usd(hi - lo)}`, "The exposure above the accrued amount is reasonably possible, so it's disclosed.")}.</p>
      <p><b>Suit B.</b> Because a loss is reasonably possible, we will ${ed(`accrue ${usd(z)}`, ["disclose the matter in the notes without accruing it", "neither accrue nor disclose it"], "disclose the matter in the notes without accruing it", "Reasonably possible losses are disclosed, not accrued.")}.</p>
      <p><b>Suit C.</b> Because the gain is probable, we will ${ed(`record a receivable and a gain of ${usd(g)}`, ["not record the gain, and may disclose it without misleading readers about how likely it is"], "not record the gain, and may disclose it without misleading readers about how likely it is", "Gain contingencies aren't recognized until realized (ASC 450-30-25).")}.</p>`,
      "Probable and estimable: accrue (the minimum when no amount in the range is better). Reasonably possible: disclose. Gains: don't record until realized.");
  }
  function farLease() {
    const c = CO(), P = rnd(20, 90) * 1000, n = rnd(3, 8), r = pk([0.05, 0.06, 0.07, 0.08]), fin = Math.random() < 0.5;
    const L = fin ? rnd(n, Math.floor(n / 0.75)) : Math.floor(n / 0.75) + rnd(1, 6);
    const pvDue = R(P * pvA(r, n) * (1 + r)), pvOrd = R(P * pvA(r, n)), fv = Math.ceil(pvDue / 0.8 / 1000) * 1000, idc = rnd(2, 12) * 500;
    const cls = fin ? "a finance lease" : "an operating lease", wrongCls = fin ? "an operating lease" : "a finance lease";
    const exp = fin ? "amortization of the right-of-use asset and interest on the lease liability, shown separately" : "a single lease cost on a straight-line basis";
    const expWrong = fin ? "a single lease cost on a straight-line basis" : "amortization of the right-of-use asset and interest on the lease liability, shown separately";
    return drs("Lease memo",
      `Review the draft memo on ${c}'s new equipment lease (lessee accounting under ASC 842). Use the lease terms in the exhibit.`,
      [{ t: "Lease terms", h: tbl(["Term", "Detail"], [["Annual payment, due at the start of each year", usd(P)], ["Lease term", `${n} years`], ["Economic life of the equipment", `${L} years`], ["Fair value of the equipment", usd(fv)], ["Rate implicit in the lease (known)", `${r * 100}%`], ["Initial direct costs paid by the lessee", usd(idc)], ["Other terms", "No ownership transfer, no purchase option, not specialized"]]) },
       { t: "PV factors", h: tbl(["Factor", `${r * 100}%, ${n} periods`], [["PV of an ordinary annuity of 1", fmt(pvA(r, n), 4)], ["PV of an annuity due of 1", fmt(pvA(r, n) * (1 + r), 4)]]) }],
      D`<h4 class="dr-hd">Memo: Equipment lease, ${c}</h4>
      <p><b>Classification.</b> The lease term is ${fmt((n / L) * 100, 1)}% of the equipment's economic life, and the present value of the payments is about ${fmt((pvDue / fv) * 100, 0)}% of its fair value. The lease is therefore ${ed(wrongCls, [cls], cls, fin ? "A term that's a major part (75% or more, a common threshold) of the economic life makes it a finance lease." : "The term is less than a major part (75%) of the economic life, the PV is under substantially all (90%) of fair value, and no other criterion is met, so it's an operating lease.")}.</p>
      <p><b>Initial measurement.</b> The lease liability is ${ed(usd(P * n), [usd(pvOrd), usd(pvDue)], usd(pvDue), `Payments are due at the start of each year, so use the annuity due factor: ${usd(P)} × ${fmt(pvA(r, n) * (1 + r), 4)} = ${usd(pvDue)}.`)}. The right-of-use asset equals the lease liability ${ed("minus", ["plus"], "plus", "Initial direct costs are added to the right-of-use asset.")} initial direct costs of ${usd(idc)}.</p>
      <p><b>Expense.</b> Each year, ${c} will recognize ${ed(expWrong, [exp], exp, fin ? "Finance leases show amortization and interest separately." : "Operating leases show a single straight-line lease cost.")}.</p>
      <p><b>Short-term exemption.</b> Because the term is longer than 12 months, ${ed("the company may elect not to record a right-of-use asset", ["the short-term lease exemption doesn't apply"], "the short-term lease exemption doesn't apply", "The election only applies to leases of 12 months or less.")}.</p>`,
      "Test classification against the criteria, use the annuity due factor for payments at the start of each period, and add initial direct costs to the right-of-use asset.");
  }
  function farBond() {
    const c = CO(), F = rnd(5, 20) * 100000, s = pk([0.04, 0.05, 0.06, 0.07, 0.08]), m = s + pk([-0.02, -0.01, 0.01, 0.02]), n = pk([5, 8, 10]);
    const price = R(F * s * pvA(m, n) + F * pv1(m, n)), prem = price > F, cash = R(F * s), intExp = R(price * m), amort = Math.abs(intExp - cash);
    const kind = prem ? "premium" : "discount", other = prem ? "discount" : "premium";
    return drs("Bond memo",
      `Review the draft memo on ${c}'s bond issue on January 1, ${YR}. Use the bond terms and PV factors in the exhibits.`,
      [{ t: "Bond terms", h: tbl(["Term", "Detail"], [["Face amount", usd(F)], ["Stated rate, paid annually Dec 31", `${s * 100}%`], ["Market rate at issue", `${R(m * 100)}%`], ["Term", `${n} years`], ["Issue costs", usd(rnd(10, 40) * 1000)]]) },
       { t: "PV factors", h: tbl(["Factor", `${R(m * 100)}%, ${n} periods`], [["PV of 1", fmt(pv1(m, n), 4)], ["PV of an ordinary annuity of 1", fmt(pvA(m, n), 4)]]) }],
      D`<h4 class="dr-hd">Memo: Bond issue, ${c}</h4>
      <p>Because the stated rate is ${prem ? "above" : "below"} the market rate, the bonds were issued at a ${ed(other, [kind], kind, prem ? "Paying more than the market rate makes the bonds worth more than face: a premium." : "Paying less than the market rate makes the bonds worth less than face: a discount.")}. The issue price was ${ed(usd(F), [usd(price), usd(R(F * s * pvA(s, n) + F * pv1(s, n)) + (prem ? -1 : 1) * R(F * Math.abs(m - s)))], usd(price), `PV of interest ${usd(F * s)} × ${fmt(pvA(m, n), 4)} + PV of face ${usd(F)} × ${fmt(pv1(m, n), 4)} = ${usd(price)}, using the market rate.`)}.</p>
      <p>Interest expense for ${YR} is ${ed(`${usd(cash)}, the cash interest paid`, [`${usd(intExp)}, the carrying amount times the market rate`], `${usd(intExp)}, the carrying amount times the market rate`, `Effective interest method: ${usd(price)} × ${R(m * 100)}% = ${usd(intExp)}.`)}, so ${kind} amortization for ${YR} is ${ed(usd(R(Math.abs(price - F) / n)), [usd(amort)], usd(amort), `Interest expense ${usd(intExp)} − cash ${usd(cash)} = ${usd(amort)}. Straight-line is only allowed if not materially different.`)}.</p>
      <p>Bond issue costs are ${ed("recorded as a separate asset and amortized", ["deducted from the carrying amount of the bonds"], "deducted from the carrying amount of the bonds", "Debt issuance costs are a direct deduction from the debt's carrying amount.")}.</p>`,
      "Price the bonds at the market rate, then compute interest with the effective interest method.");
  }
  function regHome() {
    const p = PPL(), mfj = Math.random() < 0.5, buy = rnd(180, 450, 5) * 1000, imp = rnd(10, 80, 5) * 1000, sale = buy + imp + rnd(150, 700, 5) * 1000, cost = R(sale * 0.06 / 1000) * 1000, yrs = rnd(3, 12);
    const gain = sale - cost - buy - imp, excl = mfj ? 500000 : 250000, tax = Math.max(0, gain - excl);
    return drs("Client memo",
      `Review the draft email to ${p} about the sale of their home. Use the client facts in the exhibit.`,
      [{ t: "Client facts", h: tbl(["Item", "Detail"], [["Filing status", mfj ? "Married filing jointly (both spouses lived there)" : "Single"], ["Purchase price", usd(buy)], ["Capital improvements", usd(imp)], [`Sale price (${YR})`, usd(sale)], ["Selling costs", usd(cost)], ["Owned and used as main home", `${yrs} years`]]) }],
      D`<p>Hi ${p},</p><p>Your realized gain on the sale is ${ed(usd(sale - buy), [usd(gain), usd(sale - cost - buy)], usd(gain), `Amount realized ${usd(sale - cost)} − adjusted basis ${usd(buy + imp)} (price plus improvements) = ${usd(gain)}.`)}.</p>
      <p>Because you owned and used the home as your main home for at least ${ed("3 of the last 5 years", ["2 of the last 5 years"], "2 of the last 5 years", "§121 requires ownership and use for 2 of the 5 years before the sale.")}, you can exclude up to ${ed(usd(mfj ? 250000 : 500000), [usd(excl)], usd(excl), mfj ? "Married filing jointly: up to $500,000." : "Single: up to $250,000.")} of the gain under Section 121.</p>
      <p>Your taxable gain is ${ed(usd(gain), [usd(tax), usd(Math.max(0, sale - buy - excl))], usd(tax), `${usd(gain)} − ${usd(excl)} exclusion = ${usd(tax)}${tax ? "" : " (the whole gain is excluded)"}.`)}. Any taxable gain is taxed as ${ed("ordinary income", ["long-term capital gain"], "long-term capital gain", "A home held more than a year is a capital asset held long term.")}.</p>
      <p>For future reference, a loss on the sale of a personal residence ${ed("is deductible as a capital loss", ["isn't deductible"], "isn't deductible", "Losses on personal-use property aren't deductible.")}.</p>`,
      "Compute the gain using adjusted basis and net proceeds, then apply the §121 tests and the exclusion amount for the filing status.");
  }
  function regCapital() {
    const p = PPL(), wash = rnd(3, 12) * 1000, stg = rnd(2, 8) * 1000, ltl = stg + rnd(5, 15) * 1000, net = ltl - stg, carry = net - 3000;
    return drs("Client memo",
      `Review the draft email to ${p} about ${YR} stock sales. ${p} files single. Use the trades in the exhibit.`,
      [{ t: `${YR} trades`, h: tbl(["Trade", "Result"], [["Stock A: sold Dec 10; same stock bought back Dec 28", `Loss ${usd(wash)}`], ["Stock B: held 7 months", `Gain ${usd(stg)}`], ["Stock C: held 4 years", `Loss ${usd(ltl)}`]]) }],
      D`<p>Hi ${p},</p><p>The ${usd(wash)} loss on Stock A ${ed("is deductible this year", ["is disallowed under the wash sale rule and added to the basis of the replacement shares"], "is disallowed under the wash sale rule and added to the basis of the replacement shares", "You bought the same stock back within 30 days, so the loss is deferred into the new shares' basis.")}. The wash sale window is ${ed("15 days", ["30 days before or after the sale"], "30 days before or after the sale", "The window runs 30 days on either side of the sale.")}.</p>
      <p>Netting Stock B and Stock C gives a net capital loss of ${ed(usd(net + wash), [usd(net), usd(ltl)], usd(net), `${usd(ltl)} loss − ${usd(stg)} gain = ${usd(net)}. Stock A is excluded.`)}. You can deduct ${ed("the full net loss", ["$3,000 of it"], "$3,000 of it", "Individuals deduct up to $3,000 of net capital loss a year ($1,500 married filing separately).")} against other income this year.</p>
      <p>The remaining ${usd(carry)} ${ed("carries back 3 years", ["carries forward indefinitely"], "carries forward indefinitely", "Individuals carry net capital losses forward with no time limit; there's no carryback.")}.</p>`,
      "Pull out the wash sale first, net the rest, then apply the $3,000 limit and the carryforward rule.");
  }
  function tcpPartner() {
    const p = PPL(), c = CO(), fmv = rnd(60, 200) * 1000, b = R(fmv * (0.3 + Math.random() * 0.4) / 1000) * 1000, cash = rnd(10, 50) * 1000, liab = rnd(10, 60) * 1000, inc = rnd(10, 40) * 1000;
    const start = b + cash, dist = rnd(5, 30) * 1000, end = start + liab + inc - dist;
    return drs("Partnership basis memo",
      `${p} joined ${c} LLC (taxed as a partnership) on January 1, ${YR}. Review the draft memo on ${p}'s outside basis.`,
      [{ t: "Facts", h: tbl(["Item", "Amount"], [["Land contributed: fair value", usd(fmv)], [`Land contributed: ${p}'s adjusted basis`, usd(b)], ["Cash contributed", usd(cash)], [`${p}'s share of partnership liabilities`, usd(liab)], [`${p}'s share of ${YR} ordinary income`, usd(inc)], [`Cash distributed to ${p} in ${YR}`, usd(dist)]]) }],
      D`<h4 class="dr-hd">Memo: ${p}'s basis in ${c} LLC</h4>
      <p>Contributing the land ${ed(`triggers a gain of ${usd(fmv - b)}`, ["is generally tax-free under §721"], "is generally tax-free under §721", "Contributions of property for a partnership interest generally aren't taxed.")}. ${p}'s initial basis is ${ed(usd(fmv + cash), [usd(start)], usd(start), `Carryover basis of the land ${usd(b)} + cash ${usd(cash)} = ${usd(start)}.`)}.</p>
      <p>${p}'s share of partnership liabilities ${ed("doesn't affect basis", ["increases basis"], "increases basis", "§752 treats an increase in a partner's share of liabilities as a cash contribution.")}.</p>
      <p>After income and the distribution, ${p}'s basis at year-end is ${ed(usd(start + inc - dist), [usd(end), usd(fmv + cash + liab + inc - dist)], usd(end), `${usd(start)} + liabilities ${usd(liab)} + income ${usd(inc)} − distribution ${usd(dist)} = ${usd(end)}.`)}.</p>
      <p>If a later cash distribution exceeds ${p}'s basis, the excess ${ed("isn't taxable", ["is taxable as gain"], "is taxable as gain", "§731: cash distributed in excess of outside basis is recognized as gain.")}.</p>`,
      "Start with carryover basis plus cash, add liabilities and income, subtract distributions.");
  }
  function tcpScorp() {
    const p = PPL(), c = CO(), sb = rnd(10, 40) * 1000, loan = rnd(5, 30) * 1000, loss = sb + rnd(5, 50) * 1000, ded = Math.min(loss, sb + loan), susp = loss - ded;
    return drs("S corporation memo",
      `Review the draft memo on ${p}'s ${YR} loss from ${c}, Inc., an S corporation where ${p} is the only shareholder.`,
      [{ t: "Facts", h: tbl(["Item", "Amount"], [["Stock basis, January 1", usd(sb)], [`Loan ${p} made directly to the corporation`, usd(loan)], [`Corporation's bank loan, guaranteed by ${p}`, usd(rnd(50, 200) * 1000)], [`${YR} ordinary loss passed through`, usd(loss)]]) }],
      D`<h4 class="dr-hd">Memo: ${p}'s ${YR} loss from ${c}, Inc.</h4>
      <p>${p}'s basis includes ${ed("the corporation's bank loan, because " + p + " guaranteed it", ["the loan " + p + " made directly to the corporation"], "the loan " + p + " made directly to the corporation", "Only direct shareholder loans create debt basis. A guarantee doesn't, unless the shareholder actually pays.")}.</p>
      <p>Losses reduce ${ed("debt basis first", ["stock basis first, then debt basis"], "stock basis first, then debt basis", "Stock basis is used up before debt basis.")}. ${p} can deduct ${ed(usd(loss), [usd(ded), usd(sb)], usd(ded), `Deductible loss is limited to stock basis ${usd(sb)} + debt basis ${usd(loan)} = ${usd(sb + loan)}${susp ? "" : ", which covers the whole loss"}.`)} this year.</p>
      <p>${susp ? `The ${usd(susp)} that can't be deducted ` : "Any loss that can't be deducted "}${ed("is lost permanently", ["carries forward indefinitely until " + p + " has basis again"], "carries forward indefinitely until " + p + " has basis again", "Suspended S corporation losses carry forward until basis is restored.")}.</p>
      <p>As a reminder, an S corporation can have up to ${ed("75 shareholders", ["100 shareholders"], "100 shareholders", "§1361 allows up to 100 shareholders (family members can count as one).")}.</p>`,
      "Basis is stock basis plus direct shareholder loans. The loss is limited to that total, and the excess carries forward.");
  }
  function barVariance() {
    const c = CO(), q = pk([2, 3, 4, 5]), sp = pk([4, 5, 6, 8, 10, 12]), units = rnd(2, 8) * 1000, sq = q * units, aq = sq + rnd(1, 8) * 50 * pk([-1, 1]), ap = sp + pk([-0.5, -0.25, 0.25, 0.5, 0.75]);
    const pv = (ap - sp) * aq, qv = (aq - sq) * sp, lbl = v => `${usd(Math.abs(v))} ${v > 0 ? "unfavorable" : "favorable"}`, flip = v => `${usd(Math.abs(v))} ${v > 0 ? "favorable" : "unfavorable"}`;
    return drs("Variance memo",
      `Review the draft memo explaining ${c}'s direct materials variances for June. Use the cost data in the exhibit.`,
      [{ t: "Standard cost data", h: tbl(["Item", "Amount"], [["Standard quantity per unit", `${q} lbs`], ["Standard price", `${usd(sp)} per lb`], ["Units produced", fmt(units)], ["Materials purchased and used", `${fmt(aq)} lbs`], ["Actual price paid", `$${fmt(ap, 2)} per lb`]]) }],
      D`<h4 class="dr-hd">Memo: June materials variances, ${c}</h4>
      <p>The materials price variance is ${ed(flip(pv), [lbl(pv), lbl((ap - sp) * sq)], lbl(pv), `(Actual price $${fmt(ap, 2)} − standard $${fmt(sp, 2)}) × actual quantity ${fmt(aq)} = ${lbl(pv)}.`)}. The materials quantity variance is ${ed(lbl((aq - sq) * ap), [lbl(qv), flip(qv)].filter(x => x !== lbl((aq - sq) * ap)), lbl(qv), `(Actual quantity ${fmt(aq)} − standard quantity ${fmt(sq)}) × standard price ${usd(sp)} = ${lbl(qv)}.`)}.</p>
      <p>The ${ed("production manager", ["purchasing manager"], "purchasing manager", "Purchasing controls the price paid, so it usually answers for the price variance.")} is usually responsible for the price variance.</p>
      <p>Standard quantity allowed is based on ${ed("units budgeted", ["actual units produced"], "actual units produced", "Variances compare actual inputs to the standard allowed for actual output.")}.</p>`,
      "Price variance uses actual quantity; quantity variance uses standard price and the standard quantity allowed for actual output.");
  }
  function barRatios() {
    const c = CO(), cash = rnd(40, 150) * 1000, sti = rnd(10, 60) * 1000, ar = rnd(80, 300) * 1000, inv = rnd(100, 400) * 1000, pre = rnd(5, 30) * 1000, cl = rnd(150, 450) * 1000, begInv = inv + rnd(2, 8) * 10000 * pk([-1, 1]), cogs = rnd(9, 20) * 100000;
    const ca = cash + sti + ar + inv + pre, cur = ca / cl, quick = (cash + sti + ar) / cl, turn = cogs / ((begInv + inv) / 2), dsi = 365 / turn;
    const x = v => fmt(v, 2);
    return drs("Ratio analysis memo",
      `Review the analyst's draft memo on ${c}'s liquidity at December 31, ${YR}. Use the financial data in the exhibit.`,
      [{ t: "Financial data", h: tbl(["Item", "Amount"], [["Cash", usd(cash)], ["Short-term investments", usd(sti)], ["Accounts receivable, net", usd(ar)], ["Inventory, Dec 31", usd(inv)], ["Inventory, Jan 1", usd(begInv)], ["Prepaid expenses", usd(pre)], ["Current liabilities", usd(cl)], ["Cost of goods sold", usd(cogs)]]) }],
      D`<h4 class="dr-hd">Memo: Liquidity, ${c}</h4>
      <p>The current ratio is ${ed(x((cash + sti + ar) / cl), [x(cur), x(cl / ca)], x(cur), `Current assets ${usd(ca)} ÷ current liabilities ${usd(cl)} = ${x(cur)}.`)}. The quick ratio is ${ed(x((ca - pre) / cl), [x(quick), x(cur)], x(quick), `(Cash + short-term investments + receivables) ${usd(cash + sti + ar)} ÷ ${usd(cl)} = ${x(quick)}. Inventory and prepaids are left out.`)}.</p>
      <p>Inventory turnover is ${ed(x(cogs / inv), [x(turn)], x(turn), `COGS ${usd(cogs)} ÷ average inventory ${usd((begInv + inv) / 2)} = ${x(turn)}.`)} times, so inventory is held about ${ed(fmt(365 / (cogs / inv), 1), [fmt(dsi, 1)], fmt(dsi, 1), `365 ÷ ${x(turn)} = ${fmt(dsi, 1)} days.`)} days.</p>
      <p>A quick ratio below the current ratio means ${ed("the company holds a lot of cash", ["part of current assets is tied up in inventory and prepaids"], "part of current assets is tied up in inventory and prepaids", "The quick ratio drops the less liquid current assets.")}.</p>`,
      "Recompute each ratio from the data. Watch for average vs. ending inventory and which assets the quick ratio leaves out.");
  }
  function iscSoc() {
    const c = CO(), svc = pk(["PayPoint Services", "Ledgerly Cloud", "ClearRun Payroll"]);
    return drs("Service organization memo",
      `${c} outsources payroll to ${svc}. Review the audit senior's draft memo on using the service organization's report.`,
      [{ t: "Facts", h: `<ul><li>Payroll is a significant process for ${c}'s financial statements.</li><li>${svc}'s report covers October 1, ${YR - 1} to September 30, ${YR}. ${c}'s year-end is December 31, ${YR}.</li><li>${svc} uses a separate data center company to host its systems. Those controls are excluded from the report.</li></ul>` }],
      D`<h4 class="dr-hd">Memo: Use of ${svc} report</h4>
      <p>Because we need assurance over controls relevant to ${c}'s financial reporting, we requested a ${ed("SOC 2", ["SOC 1", "SOC 3"], "SOC 1", "SOC 1 reports cover controls relevant to user entities' internal control over financial reporting. SOC 2 covers security, availability and similar criteria.")} report.</p>
      <p>We obtained a ${ed("Type 1", ["Type 2"], "Type 2", "Type 2 covers design and operating effectiveness over a period. Type 1 covers design at a point in time.")} report, which covers the design and operating effectiveness of controls over a period.</p>
      <p>The report lists complementary user entity controls, which ${ed(svc + " performs", [c + " must have in place"], c + " must have in place", "Complementary user entity controls are the user's responsibility, and the user auditor tests them.")}.</p>
      <p>Because the data center's controls are excluded, ${svc} used the ${ed("inclusive method", ["carve-out method"], "carve-out method", "Carve-out excludes the subservice organization's controls. The inclusive method includes them.")}.</p>
      <p>For October 1 through December 31, ${YR}, we will ${ed("rely on the report without further work", [`obtain a bridge letter from ${svc} and perform additional procedures for the gap period`], `obtain a bridge letter from ${svc} and perform additional procedures for the gap period`, "The report doesn't cover the last three months, so more evidence is needed for that gap.")}.</p>`,
      "Match the report type to the need (SOC 1, Type 2), and check who owns complementary user entity controls and how subservice organizations are handled.");
  }
  function iscItgc() {
    const c = CO(), rpo = pk([1, 2, 4, 8]), rto = pk([4, 12, 24, 48]);
    return drs("IT controls memo",
      `Review the draft IT general controls memo for ${c}. The exhibit has the client's continuity targets.`,
      [{ t: "Continuity targets", h: tbl(["Target", "Value"], [["Recovery point objective (RPO)", `${rpo} hours`], ["Recovery time objective (RTO)", `${rto} hours`]]) }],
      D`<h4 class="dr-hd">Memo: IT general controls, ${c}</h4>
      <p><b>Change management.</b> To keep duties separate, developers ${ed("should be able to move their own changes into production", ["should not be able to move their own changes into production"], "should not be able to move their own changes into production", "Developers promoting their own code defeats change-management segregation.")}.</p>
      <p><b>Access.</b> Access should be granted based on ${ed("seniority", ["least privilege"], "least privilege", "Users get only the access their job requires.")}, and terminated employees' access should be removed ${ed("at the next quarterly access review", ["promptly on termination"], "promptly on termination", "Waiting for a quarterly review leaves active accounts for former employees.")}.</p>
      <p><b>Continuity.</b> The ${rpo}-hour RPO means ${ed(`systems must be back online within ${rpo} hours`, [`no more than ${rpo} hours of data can be lost`], `no more than ${rpo} hours of data can be lost`, `RPO is about data loss. Downtime is the RTO (${rto} hours here).`)}. A ${ed("cold site", ["hot site"], "hot site", "A hot site is fully equipped with current data for near-immediate failover. A cold site is space and power only.")} has fully configured hardware and current data.</p>
      <p><b>Data protection.</b> Encrypting data at rest mainly protects ${ed("availability", ["confidentiality"], "confidentiality", "Encryption keeps data unreadable to unauthorized people.")}.</p>`,
      "Check each control statement against basic ITGC principles: segregation, least privilege, timely removal, and the RPO/RTO definitions.");
  }


  /* ---------- which drill? ---------- */
  const first = Object.keys(TOPICS)[0];
  const SETS = {
    risk: { src: "auc", R: R_AUD, D: [audReport, audPlan] },
    cl: { src: "asc", R: R_FAR, D: [farContingency, farLease, farBond] },
    bonds: { src: "asc", R: R_FAR, D: [farContingency, farLease, farBond] },
    ind: { src: "irc", R: R_REG, D: [regHome, regCapital] },
    ent: { src: "irc", R: R_TCP, D: [tcpPartner, tcpScorp] },
    man: { src: "asc", R: R_BAR, D: [barVariance, barRatios] },
    itgc: { src: null, R: null, D: [iscSoc, iscItgc] }
  };
  const set = SETS[first];
  if (!set) return;

  const SRC = {
    asc: { name: "FASB Accounting Standards Codification", pre: "ASC", ph: "e.g. 330-10-35", parts: 3 },
    auc: { name: "AICPA Professional Standards: AU-C sections", pre: "AU-C", ph: "e.g. 320", parts: 1 },
    irc: { name: "Internal Revenue Code", pre: "IRC §", ph: "e.g. 1031", parts: 1 }
  };
  const resGen = set.R ? set.R.map(([fq, a, w]) => co => {
    const who = set.src === "irc" ? PPL() : (typeof co === "string" ? co : CO());
    return { kind: "res", label: { asc: "ASC citation", auc: "AU-C citation", irc: "IRC citation" }[set.src], src: set.src, q: fq(who), ansKey: a, ans: `${SRC[set.src].pre} ${a}`, w };
  }) : null;
  // Like the real exam, some highlighted text is already right: about a third of the edits
  // show the correct wording in the draft, so "keep the original" is the answer there.
  const drsGen = set.D.map(g => () => {
    const o = g();
    o.doc.forEach(x => {
      if (!x || !x.e) return;
      if (x.ans !== x.orig && x.ans !== DEL && Math.random() < 0.33) x.orig = x.ans;
      x.opts = [x.orig, ...shuf([...new Set(x.opts)].filter(v => v !== x.orig))];
    });
    o.ans = `<ol class="sim-ans">${o.doc.filter(x => x && x.e).map(x => `<li>“${x.orig}” → <b>${x.ans === x.orig ? "keep as is" : x.ans === DEL ? "delete" : x.ans}</b></li>`).join("")}</ol>`;
    return o;
  });

  if (resGen) {
    Object.defineProperty(GEN, "res", { value: resGen, enumerable: false, configurable: true });
    Object.defineProperty(TOPICS, "res", { value: "Research", enumerable: false, configurable: true });
  }
  Object.defineProperty(GEN, "drs", { value: drsGen, enumerable: false, configurable: true });
  Object.defineProperty(TOPICS, "drs", { value: "Document review", enumerable: false, configurable: true });

  /* ---------- styles ---------- */
  const css = document.createElement("style");
  css.textContent = `
.rs-lib{margin:6px 0 14px;border:1px solid var(--line);border-radius:10px;background:var(--paper);overflow:hidden}
.rs-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:8px 12px;border-bottom:1px solid var(--line);background:var(--card);font:600 .78rem var(--mono,monospace);color:var(--muted)}
.rs-search{display:flex;gap:6px;padding:10px 12px 0}
.rs-search input{flex:1;min-width:0;font:500 .92rem var(--body,system-ui);color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:8px;padding:8px 10px}
.rs-crumb{padding:8px 12px 0;font-size:.85rem;display:flex;flex-wrap:wrap;gap:4px;align-items:center}
.rs-crumb button{font:inherit;color:var(--accent);background:none;border:0;padding:0;cursor:pointer;text-decoration:underline}
.rs-list{list-style:none;margin:0;padding:6px 6px 10px;max-height:300px;overflow-y:auto;display:flex;flex-direction:column;gap:2px}
.rs-list button{display:flex;gap:10px;width:100%;text-align:left;font:500 .9rem var(--body,system-ui);color:var(--ink);background:transparent;border:1px solid transparent;border-radius:7px;padding:6px 8px;cursor:pointer}
.rs-list button:hover{background:var(--card);border-color:var(--line)}
.rs-list .rn{font:600 .82rem var(--mono,monospace);color:var(--accent);flex:none;min-width:62px}
.rs-list .rh{display:block;font-size:.8rem;color:var(--muted)}
.rs-empty{padding:8px 14px 12px;font-size:.88rem;color:var(--muted)}
.rs-ans{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.rs-ans label{font-weight:700}
.rs-ans .pre{font:600 1rem var(--mono,monospace);color:var(--muted)}
.rs-ans input{width:200px;max-width:100%;font:500 .95rem var(--mono,monospace);color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:8px;padding:9px 10px}
.rs-ans.ok input{border-color:var(--good);background:var(--good-soft)}.rs-ans.no input{border-color:var(--bad);background:var(--bad-soft)}
.dr-doc{margin:6px 0 12px;padding:16px 18px;border:1px solid var(--line);border-radius:10px;background:var(--card);font-size:.95rem;line-height:1.7}
.dr-doc p{margin:0 0 10px}.dr-doc p:last-child{margin:0}
.dr-hd{margin:0 0 10px;font:800 1rem var(--display,system-ui)}
.dr-h{font:inherit;line-height:inherit;color:var(--ink);background:var(--accent-soft);border:0;border-bottom:2px solid var(--accent);border-radius:3px;padding:0 3px;cursor:pointer;text-align:left;display:inline}
.dr-h sup{font:700 .66rem var(--mono,monospace);color:var(--accent);margin-right:3px}
.dr-h.cur{outline:2px solid var(--accent);outline-offset:1px}
.dr-h.chg .dr-t{font-style:italic}
.dr-h .del{text-decoration:line-through;opacity:.7}
.dr-h.ok{background:var(--good-soft);border-bottom-color:var(--good)}.dr-h.no{background:var(--bad-soft);border-bottom-color:var(--bad)}
.dr-panel{border:1px solid var(--accent);border-radius:10px;padding:12px 14px;background:var(--card)}
.dr-panel .dp-h{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font:600 .78rem var(--mono,monospace);color:var(--muted);margin-bottom:8px}
.dr-panel .dp-o{display:flex;flex-direction:column;gap:6px}
.dr-panel .dp-o button{font:500 .92rem var(--body,system-ui);text-align:left;color:var(--ink);background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:8px 10px;cursor:pointer}
.dr-panel .dp-o button[aria-pressed="true"]{border-color:var(--accent);background:var(--accent-soft);font-weight:700}
.dr-panel .dp-o .k{font:600 .68rem var(--mono,monospace);text-transform:uppercase;color:var(--muted);margin-right:6px}
.dr-panel .dp-nav{display:flex;gap:6px;margin-top:10px}
.dr-panel .dp-nav button{font:600 .8rem var(--mono,monospace);color:var(--muted);background:transparent;border:1px dashed var(--line);border-radius:6px;padding:4px 10px;cursor:pointer}
.dr-res{margin:6px 0 0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:.92rem}
.dr-res .x{font-weight:700}.dr-res .x.ok{color:var(--good)}.dr-res .x.no{color:var(--bad)}
.modes button.tbsb::after{content:"NEW";font:700 .58rem var(--mono,monospace);margin-left:6px;padding:1px 4px;border-radius:4px;background:var(--accent-soft,rgba(0,0,0,.08));color:var(--accent);vertical-align:2px}
.modes button.tbsb[aria-pressed="true"]::after{background:rgba(255,255,255,.25);color:inherit}`;
  document.head.appendChild(css);

  /* ---------- research rendering ---------- */
  const norm = s => String(s).toLowerCase();
  function browserHTML(src, state) {
    const q = norm(state.q || "").trim();
    let crumb = "", items = [];
    if (src === "asc") {
      if (!q && state.topic) {
        const t = ASC.find(x => x[0] === state.topic);
        crumb = `<button type="button" data-go="root">All topics</button> › ${t[0]} ${t[1]}`;
        if (state.sub) {
          crumb = `<button type="button" data-go="root">All topics</button> › <button type="button" data-go="topic">${t[0]}</button> › ${t[0]}-${state.sub} ${t[3].find(s => s[0] === state.sub)[1]}`;
          items = (t[4] || STD).map(s => ({ n: `${t[0]}-${state.sub}-${s}`, t: SECS[s], h: SEC_HINT[s] || "", pick: `${t[0]}-${state.sub}-${s}` }));
        } else items = t[3].map(s => ({ n: `${t[0]}-${s[0]}`, t: s[1], open: ["sub", s[0]] }));
      } else {
        crumb = q ? `Results for “${esc(state.q)}”` : "Browse by Topic";
        ASC.forEach(t => {
          const hay = norm(t[0] + " " + t[1] + " " + t[2]);
          if (!q || hay.includes(q) || q.split(/\s+/).every(w => hay.includes(w))) items.push({ n: t[0], t: t[1], open: ["topic", t[0]] });
          if (q) t[3].forEach(s => { if (norm(s[1]).includes(q) && !hay.includes(q)) items.push({ n: `${t[0]}-${s[0]}`, t: `${t[1]}: ${s[1]}`, open: ["sub", s[0], t[0]] }); });
        });
      }
    } else {
      const list = src === "auc" ? AUC : IRC;
      crumb = q ? `Results for “${esc(state.q)}”` : src === "auc" ? "All AU-C sections" : "Selected Code sections";
      list.forEach(s => { const hay = norm(s[0] + " " + s[1] + " " + s[2]); if (!q || hay.includes(q) || q.split(/\s+/).every(w => hay.includes(w))) items.push({ n: (src === "irc" ? "§" : "") + s[0], t: s[1], pick: s[0] }); });
    }
    return `<div class="rs-crumb">${crumb}</div>${items.length ? `<ul class="rs-list">${items.map((it, i) => `<li><button type="button" data-i="${i}"><span class="rn">${it.n}</span><span>${it.t}${it.h ? `<span class="rh">${it.h}</span>` : ""}</span></button></li>`).join("")}</ul>` : `<p class="rs-empty">No matches. Try a broader word.</p>`}`;
  }
  function renderRes() {
    const c = cur, S0 = SRC[c.src], st = { q: "", topic: null, sub: null };
    card.innerHTML = `${eyebrow(c.label)}<div class="prompt">${c.q}</div>
      <div class="rs-lib"><div class="rs-head"><span>${S0.name}</span><span>${c.src === "asc" ? "Structure only" : "Section titles"}</span></div>
        <div class="rs-search"><input id="rsQ" type="search" placeholder="Search keywords, e.g. ${c.src === "irc" ? "wash sale" : c.src === "auc" ? "confirmation" : "inventory"}" aria-label="Search the literature" autocomplete="off"></div>
        <div id="rsB"></div></div>
      <div class="rs-ans" id="rsW"><label for="rsIn">Citation</label><span class="pre">${S0.pre}</span><input id="rsIn" autocomplete="off" placeholder="${S0.ph}" aria-label="Your citation"></div>
      <p class="note" style="margin:6px 0 0">${c.src === "asc" ? "Enter Topic-Subtopic-Section. Graded to the section; on the exam you'd cite down to the paragraph from the full text." : c.src === "auc" ? "Enter the AU-C section number. On the exam you'd cite down to the paragraph." : "Enter the Code section. On the exam you'd cite down to the subsection."} Click a result to fill it in.</p>
      <div class="actions"><span class="spacer"></span><button class="btn" id="show" type="button">Show answer</button><button class="btn primary" id="go" type="button">Check</button></div><div id="out"></div>`;
    const box = document.getElementById("rsB"), inp = document.getElementById("rsIn"), qi = document.getElementById("rsQ");
    let items = [];
    const paint = () => {
      box.innerHTML = browserHTML(c.src, st);
      items = [...box.querySelectorAll(".rs-list button")];
      items.forEach(b => b.onclick = () => {
        const n = b.querySelector(".rn").textContent.replace("§", "");
        if (c.src !== "asc") { inp.value = n; inp.focus(); return; }
        const parts = n.split("-");
        if (parts.length === 1) { st.q = ""; qi.value = ""; st.topic = parts[0]; st.sub = null; }
        else if (parts.length === 2) { st.q = ""; qi.value = ""; st.topic = parts[0]; st.sub = parts[1]; }
        else { inp.value = n; inp.focus(); return; }
        paint();
      });
      box.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { if (b.dataset.go === "root") { st.topic = null; st.sub = null; } else st.sub = null; paint(); });
    };
    qi.oninput = () => { st.q = qi.value; st.topic = null; st.sub = null; paint(); };
    paint();
    const fin = revealed => {
      if (!revealed && !inp.value.trim()) { document.getElementById("out").innerHTML = `<div class="fb"><p class="note">Enter a citation, or use Show answer.</p></div>`; return; }
      const got = (inp.value.match(/\d+[A-Za-z]?/g) || []).map(x => x.toUpperCase().replace(/^0+(?=\d)/, ""));
      const want = c.ansKey.split("-").map(x => x.toUpperCase().replace(/^0+(?=\d)/, ""));
      const ok = !revealed && want.every((w, i) => got[i] === w);
      done = true; record(ok); inp.disabled = true; qi.disabled = true;
      if (!revealed) document.getElementById("rsW").classList.add(ok ? "ok" : "no");
      document.getElementById("out").innerHTML = `<div class="fb ${revealed ? "" : ok ? "good" : "bad"}"><h3>${revealed ? "Here's the answer" : ok ? "Correct" : "Not quite"}</h3><div><b>Answer:</b> ${c.ans}</div><p>${c.w}</p></div>`;
      const go = document.getElementById("go"), show = document.getElementById("show");
      show.hidden = true; go.textContent = "Next question →"; go.focus({ preventScroll: true });
    };
    inp.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); done ? next() : fin(false); } };
    document.getElementById("go").onclick = () => done ? next() : fin(false);
    document.getElementById("show").onclick = () => { if (!done) fin(true); };
  }

  /* ---------- document review rendering ---------- */
  function renderDrs() {
    const c = cur, ex = c.ex || [], edits = c.doc.filter(x => x && x.e), sel = edits.map(x => x.orig);
    let k = 0, cur_i = 0;
    const docHTML = c.doc.map(x => (x && x.e) ? `<button type="button" class="dr-h" data-e="${k}"><sup>${++k}</sup><span class="dr-t">${x.orig}</span></button>` : x).join("");
    card.innerHTML = `${eyebrow(c.label)}<div class="prompt">${c.q} Click each highlighted phrase, then keep it or choose the correct replacement.</div>
      ${ex.length ? `<div class="sim-ex"><div class="sim-tabs" role="tablist">${ex.map((e, i) => `<button type="button" role="tab" aria-selected="${i === 0}" data-t="${i}">${e.t}</button>`).join("")}</div>${ex.map((e, i) => `<div class="sim-doc" role="tabpanel" ${i ? "hidden" : ""}>${e.h}</div>`).join("")}</div>` : ""}
      <div class="dr-doc" id="drDoc">${docHTML}</div>
      <div class="dr-panel" id="drP"></div>
      <div class="actions"><span class="spacer"></span><button class="btn" id="show" type="button">Show answer</button><button class="btn primary" id="go" type="button">Check all</button></div><div id="out"></div>`;
    const tabs = [...card.querySelectorAll(".sim-tabs button")], panes = [...card.querySelectorAll(".sim-doc")];
    tabs.forEach(t => t.onclick = () => { tabs.forEach(x => x.setAttribute("aria-selected", x === t)); panes.forEach((p, i) => p.hidden = i !== +t.dataset.t); });
    if (ex.length === 1) card.querySelector(".sim-tabs").hidden = true;
    const spans = [...card.querySelectorAll(".dr-h")], panel = document.getElementById("drP");
    const seen = new Set([0]);
    const paintSpan = i => {
      const x = edits[i], s = spans[i], v = sel[i];
      s.classList.toggle("chg", v !== x.orig);
      s.querySelector(".dr-t").innerHTML = v === DEL ? `<span class="del">${x.orig}</span>` : v;
    };
    const paintPanel = () => {
      spans.forEach((s, i) => s.classList.toggle("cur", i === cur_i && !done));
      if (done) { panel.hidden = true; return; }
      const x = edits[cur_i];
      panel.innerHTML = `<div class="dp-h"><span>Edit ${cur_i + 1} of ${edits.length}</span><span>${seen.size} of ${edits.length} reviewed</span></div>
        <div class="dp-o">${x.opts.map((o, j) => `<button type="button" data-j="${j}" aria-pressed="${sel[cur_i] === o}">${o === x.orig ? `<span class="k">Original</span>` : ""}${o === DEL ? "Delete this text" : o}</button>`).join("")}</div>
        <div class="dp-nav"><button type="button" id="dpPrev" ${cur_i ? "" : "disabled"}>← Previous</button><button type="button" id="dpNext" ${cur_i < edits.length - 1 ? "" : "disabled"}>Next →</button></div>`;
      panel.querySelectorAll(".dp-o button").forEach(b => b.onclick = () => {
        sel[cur_i] = x.opts[+b.dataset.j]; paintSpan(cur_i);
        if (cur_i < edits.length - 1) { cur_i++; seen.add(cur_i); }
        paintPanel();
      });
      const pv = document.getElementById("dpPrev"), nx = document.getElementById("dpNext");
      pv.onclick = () => { cur_i--; paintPanel(); };
      nx.onclick = () => { cur_i++; seen.add(cur_i); paintPanel(); };
    };
    spans.forEach((s, i) => s.onclick = () => { if (done) return; cur_i = i; seen.add(i); paintPanel(); panel.scrollIntoView({ block: "nearest" }); });
    paintPanel();
    const grade = revealed => {
      let right = 0;
      edits.forEach((x, i) => {
        const ok = !revealed && sel[i] === x.ans; if (ok) right++;
        if (revealed) { sel[i] = x.ans; paintSpan(i); }
        else spans[i].classList.add(ok ? "ok" : "no");
      });
      done = true; paintPanel();
      const all = !revealed && right === edits.length;
      record(all);
      document.getElementById("out").innerHTML = `<div class="fb ${revealed ? "" : all ? "good" : "bad"}"><h3>${revealed ? "Here are the corrections" : all ? `All ${edits.length} edits correct` : `${right} of ${edits.length} edits correct`}</h3>
        <ol class="dr-res">${edits.map((x, i) => { const ok = sel[i] === x.ans; return `<li>${revealed ? "" : `<span class="x ${ok ? "ok" : "no"}">${ok ? "✓" : "✗"}</span> `}${x.ans === x.orig ? `Keep “${x.orig}”` : x.ans === DEL ? `Delete “${x.orig}”` : `“${x.orig}” → <b>${x.ans}</b>`}. ${x.why}</li>`; }).join("")}</ol>
        <p>${c.w}</p>${!revealed && !all ? `<p class="note">A document review counts as correct only when every edit is right. It's saved to your misses so you can redo it.</p>` : ""}</div>`;
      const go = document.getElementById("go"), show = document.getElementById("show");
      show.hidden = true; go.textContent = "Next document →"; go.focus({ preventScroll: true });
    };
    document.getElementById("go").onclick = () => done ? next() : grade(false);
    document.getElementById("show").onclick = () => { if (!done) grade(true); };
  }

  const baseDisplay = display;
  display = function () {
    if (cur && cur.kind === "res") { cur.topic = "res"; return renderRes(); }
    if (cur && cur.kind === "drs") { cur.topic = "drs"; return renderDrs(); }
    return baseDisplay.apply(this, arguments);
  };

  /* ---------- mode buttons ---------- */
  const modes = document.querySelector(".modes");
  if (modes) {
    const add = (mode, label, title) => {
      const b = document.createElement("button");
      b.type = "button"; b.dataset.mode = mode; b.className = "tbsb"; b.textContent = label; b.title = title;
      b.setAttribute("aria-pressed", "false");
      b.onclick = () => {
        S.mode = mode; if (typeof redoQ !== "undefined") redoQ = null;
        if (typeof persist === "function") persist(); if (typeof updRedoBtn === "function") updRedoBtn();
        modes.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); next();
      };
      modes.appendChild(b); return b;
    };
    const btns = {};
    if (resGen) btns.res = add("res", "Research", "Find the right citation in the authoritative literature");
    btns.drs = add("drs", "Doc review", "Edit a draft memo or report using the exhibits");
    let savedMode = null; try { savedMode = typeof store !== "undefined" ? store.get().mode : null; } catch (e) {}
    if (btns[savedMode]) btns[savedMode].onclick();
  }
  if (typeof renderMissed === "function") renderMissed();
})();
