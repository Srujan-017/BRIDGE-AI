// Invented documents for trying the app. No real organisations, people or numbers.
// Each carries a planted difficulty for later phases: an ambiguous or missing date.
import type { Lang } from "@/api/types";

export interface Sample {
  id: "scholarship" | "cropInsurance" | "bankKyc" | "healthClaim";
  lang: Lang;
  text: string;
}

export const SAMPLES: Sample[] = [
  {
    id: "scholarship",
    lang: "en",
    text: `Example District Scholarship Office
Illustrative sample. Not a real document.

Notice No. EX/SCH/2026/014

Applications are invited for the Example Merit Scholarship for students of classes 9 to 12.
Applicants must submit the completed form and the required supporting documents before the stated deadline.
The scholarship amount is Rs. 6,000 per year.

Eligibility:
1. The family's annual income must not exceed Rs. 2,50,000.
2. The student must have scored at least 60% in the previous examination.

Documents required:
1. Income certificate
2. Marks card of the previous year
3. Copy of the bank passbook
4. School bonafide certificate

Last date: 03/01/2027. Late applications will not be accepted.`,
  },
  {
    id: "cropInsurance",
    lang: "kn",
    text: `ಉದಾಹರಣೆ ತಾಲ್ಲೂಕು ಕೃಷಿ ಕಚೇರಿ
ಇದು ಕೇವಲ ಉದಾಹರಣೆ. ನಿಜವಾದ ದಾಖಲೆಯಲ್ಲ.

ಸುತ್ತೋಲೆ ಸಂ. EX/KRISHI/2026/07

ಮುಂಗಾರು ಹಂಗಾಮಿನ ಬೆಳೆ ವಿಮೆಗೆ ರೈತರಿಂದ ಅರ್ಜಿಗಳನ್ನು ಆಹ್ವಾನಿಸಲಾಗಿದೆ.
ರೈತರು ಪ್ರತಿ ಎಕರೆಗೆ ರೂ. 450 ವಿಮಾ ಕಂತು ಪಾವತಿಸಬೇಕು.
ಅರ್ಜಿ ಸಲ್ಲಿಸಲು ಕೊನೆಯ ದಿನಾಂಕ 31/07/2027.

ಅಗತ್ಯ ದಾಖಲೆಗಳು:
1. ಪಹಣಿ (RTC)
2. ಗುರುತಿನ ಚೀಟಿಯ ಪ್ರತಿ
3. ಬ್ಯಾಂಕ್ ಪಾಸ್‌ಬುಕ್ ಪ್ರತಿ
4. ಬೆಳೆ ಬಿತ್ತನೆ ಪ್ರಮಾಣಪತ್ರ

ಬೆಳೆ ಹಾನಿಯಾದರೆ 72 ಗಂಟೆಗಳೊಳಗೆ ಕೃಷಿ ಕಚೇರಿಗೆ ತಿಳಿಸಬೇಕು.`,
  },
  {
    id: "bankKyc",
    lang: "hi",
    text: `उदाहरण बैंक लिमिटेड
यह केवल एक नमूना है। असली दस्तावेज़ नहीं।

पत्र सं. EX/KYC/2026/118

प्रिय ग्राहक,
आपके बचत खाते का केवाईसी (KYC) विवरण अद्यतन करना आवश्यक है।
कृपया इस पत्र की तारीख से 15 दिनों के भीतर अपनी शाखा में दस्तावेज़ जमा करें।
ऐसा न करने पर खाते में लेन-देन अस्थायी रूप से रोका जा सकता है।

आवश्यक दस्तावेज़:
1. पहचान प्रमाण की प्रति
2. पते का प्रमाण
3. हाल की पासपोर्ट आकार की फ़ोटो

इस प्रक्रिया के लिए कोई शुल्क नहीं है।
बैंक कभी भी फ़ोन पर आपका ओटीपी या पिन नहीं माँगता।`,
  },
  {
    id: "healthClaim",
    lang: "en",
    text: `Example Health Insurance Company
Illustrative sample. Not a real document.

Claim Ref. No. EX-CLM-000123

Dear Policyholder,
We have received your hospitalisation claim of Rs. 48,500.
We need the documents listed below to process it. Please send them within 30 days of discharge.

1. Discharge summary
2. Original hospital bills and payment receipts
3. Prescription from the treating doctor
4. A cancelled cheque

An amount of Rs. 3,200 for non-medical items is not payable under the policy.
If the documents are not received in time, the claim may be closed.`,
  },
];
