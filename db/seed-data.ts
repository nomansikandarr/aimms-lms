import type {
  Certificate,
  Course,
  CourseCategory,
  Enrollment,
  Lesson,
  LessonProgress,
  LessonType,
  Module,
  Quiz,
  User,
} from "../lib/types";

// Public-domain sample videos (Blender open movies). Admins replace these
// with the institute's own unlisted YouTube IDs in the course builder.
const VIDEOS = ["aqz-KE-bpKQ", "eRsGyueVLvQ", "R6MlUcmOul8"];
const SAMPLE_PDF = "/sample-handout.pdf";

// ---------------------------------------------------------------- users
export const users: User[] = [
  {
    id: "u-admin-1",
    name: "Sadia Afridi",
    email: "admin@aimms.edu.pk",
    phone: "+92 51 2345 678",
    role: "admin",
    city: "Islamabad",
    createdAt: "2025-08-01T09:00:00Z",
  },
  { id: "u-1", name: "Ahmed Raza", email: "ahmed.raza@gmail.com", phone: "+92 300 5123456", cnic: "61101-4567891-3", role: "student", city: "Islamabad", createdAt: "2026-01-10T10:00:00Z" },
  { id: "u-2", name: "Ayesha Siddiqui", email: "ayesha.siddiqui@gmail.com", phone: "+92 321 4455667", cnic: "37405-2233445-6", role: "student", city: "Rawalpindi", createdAt: "2026-01-12T10:00:00Z" },
  { id: "u-3", name: "Muhammad Bilal Khan", email: "bilal.khan@yahoo.com", phone: "+92 333 9081726", cnic: "17301-8899001-1", role: "student", city: "Peshawar", createdAt: "2026-02-02T10:00:00Z" },
  { id: "u-4", name: "Fatima Noor", email: "fatima.noor@hotmail.com", phone: "+92 345 6677889", cnic: "61101-1122334-4", role: "student", city: "Islamabad", createdAt: "2026-02-18T10:00:00Z" },
  { id: "u-5", name: "Usman Tariq", email: "usman.tariq@gmail.com", phone: "+92 312 3344556", cnic: "35202-5566778-9", role: "student", city: "Lahore", createdAt: "2026-03-05T10:00:00Z" },
  { id: "u-6", name: "Zainab Akhtar", email: "zainab.akhtar@gmail.com", phone: "+92 301 2233445", cnic: "37405-9988776-2", role: "student", city: "Attock", createdAt: "2026-04-11T10:00:00Z" },
  { id: "u-7", name: "Hamza Yousafzai", email: "hamza.yousafzai@outlook.com", phone: "+92 336 7788990", cnic: "15602-3344556-7", role: "student", city: "Mardan", createdAt: "2026-06-20T10:00:00Z" },
  { id: "u-8", name: "Mehwish Iqbal", email: "mehwish.iqbal@gmail.com", phone: "+92 322 1029384", cnic: "61101-6655443-8", role: "student", city: "Islamabad", createdAt: "2026-09-01T10:00:00Z" },
];

// --------------------------------------------------------------- courses
type L = [title: string, type: LessonType, minutes: number, extra?: string];
type M = [title: string, lessons: L[]];

let vidIdx = 0;
function buildCourse(
  id: string,
  slug: string,
  title: string,
  category: CourseCategory,
  description: string,
  durationLabel: string,
  thumb: string,
  mods: M[],
  status: Course["status"] = "published",
): Course {
  const modules: Module[] = mods.map(([mTitle, lessons], mi) => {
    const moduleId = `${id}-m${mi + 1}`;
    return {
      id: moduleId,
      courseId: id,
      title: mTitle,
      position: mi + 1,
      lessons: lessons.map(([lTitle, type, minutes, extra], li): Lesson => {
        const lesson: Lesson = {
          id: `${moduleId}-l${li + 1}`,
          moduleId,
          title: lTitle,
          type,
          durationMinutes: minutes,
          position: li + 1,
          description:
            type === "video"
              ? `Video lecture covering ${lTitle.toLowerCase()}. Watch fully, then review the attached notes.`
              : type === "pdf"
                ? `Reading material: ${lTitle.toLowerCase()}. Download the handout and keep it for practical sessions.`
                : `Assessment for this module. You need the pass mark to complete the lesson.`,
        };
        if (type === "video") {
          lesson.youtubeId = VIDEOS[vidIdx++ % VIDEOS.length];
          lesson.pdfUrl = SAMPLE_PDF;
        }
        if (type === "pdf") lesson.pdfUrl = SAMPLE_PDF;
        if (type === "quiz") lesson.quizId = extra;
        return lesson;
      }),
    };
  });
  return {
    id,
    slug,
    title,
    category,
    description,
    durationLabel,
    thumbnailUrl: thumb,
    status,
    createdAt: "2026-01-02T08:00:00Z",
    updatedAt: "2026-11-20T08:00:00Z",
    modules,
  };
}

export const courses: Course[] = [
  buildCourse(
    "c-1",
    "clinical-assistant-pharmacy",
    "Clinical Assistant in Pharmacy",
    "Medical & Health",
    "Hands-on diploma for pharmacy counter and hospital dispensary work: drug classes, prescription handling, storage, dosage calculation and patient counselling.",
    "1 year",
    "",
    [
      ["Foundations of Pharmacy Practice", [
        ["Role of a Pharmacy Assistant in Pakistan", "video", 14],
        ["Pharmacy Act & DRAP Regulations", "pdf", 20],
        ["Reading a Prescription Correctly", "video", 18],
        ["Medical Abbreviations Handbook", "pdf", 15],
      ]],
      ["Pharmacology Basics", [
        ["Drug Classifications Overview", "video", 22],
        ["Antibiotics: Uses & Misuse", "video", 19],
        ["Analgesics and Anti-inflammatories", "video", 16],
        ["Common Drug Interactions Chart", "pdf", 12],
      ]],
      ["Dispensing & Patient Care", [
        ["Dosage Calculations for Adults & Children", "video", 25],
        ["Cold Chain & Medicine Storage", "pdf", 14],
        ["Counselling Patients at the Counter", "video", 17],
        ["Module Assessment: Dispensing", "quiz", 10, "q-1"],
      ]],
    ],
  ),
  buildCourse(
    "c-2",
    "autocad-2d-3d",
    "AutoCAD 2D & 3D",
    "Engineering & Technical",
    "Drafting for civil, mechanical and architectural drawings — from the AutoCAD interface to 3D solid modelling and plotting to scale.",
    "6 months",
    "",
    [
      ["Getting Started with AutoCAD", [
        ["Interface, Workspaces & Units", "video", 15],
        ["Drawing Lines, Circles & Polylines", "video", 21],
        ["Keyboard Shortcuts Reference", "pdf", 8],
      ]],
      ["2D Drafting & Annotation", [
        ["Layers, Linetypes & Properties", "video", 18],
        ["Dimensioning to Standard", "video", 20],
        ["Hatching and Text Styles", "video", 14],
        ["Floor Plan Exercise Brief", "pdf", 10],
      ]],
      ["3D Modelling & Plotting", [
        ["Extrude, Revolve & Sweep", "video", 24],
        ["Boolean Operations on Solids", "video", 19],
        ["Layouts, Viewports & Plot Scale", "video", 17],
        ["Final Project Specification", "pdf", 12],
      ]],
    ],
  ),
  buildCourse(
    "c-3",
    "health-safety-environment",
    "Health, Safety & Environment (HSE)",
    "Safety",
    "Industrial safety diploma covering hazard identification, risk assessment, PPE, fire safety, first aid and environmental management for oil & gas, construction and factories.",
    "6 months",
    "",
    [
      ["Introduction to HSE", [
        ["Why Safety Matters: Accident Causation", "video", 16],
        ["OSHA & ISO 45001 at a Glance", "pdf", 18],
        ["Roles of an HSE Officer", "video", 12],
      ]],
      ["Hazards & Risk Assessment", [
        ["Hazard Identification (HAZID)", "video", 20],
        ["Risk Matrix & Control Hierarchy", "video", 22],
        ["Personal Protective Equipment", "video", 15],
        ["Job Safety Analysis Template", "pdf", 10],
      ]],
      ["Emergency & Environment", [
        ["Fire Classes & Extinguishers", "video", 18],
        ["First Aid at the Workplace", "video", 21],
        ["Waste Segregation & Environmental Law", "pdf", 14],
        ["Module Assessment: Workplace Safety", "quiz", 10, "q-2"],
      ]],
    ],
  ),
  buildCourse(
    "c-4",
    "industrial-electrician",
    "Industrial Electrician",
    "Engineering & Technical",
    "Practical electrical diploma: circuits, wiring, motors, control panels and safe working on low-voltage industrial installations.",
    "1 year",
    "",
    [
      ["Electrical Fundamentals", [
        ["Voltage, Current & Resistance", "video", 17],
        ["Using a Digital Multimeter", "video", 14],
        ["Electrical Symbols Chart", "pdf", 9],
      ]],
      ["Wiring & Installation", [
        ["House vs Industrial Wiring", "video", 19],
        ["Cable Sizing & Breakers", "video", 23],
        ["Earthing and Lightning Protection", "video", 16],
        ["Wiring Regulations Summary", "pdf", 12],
      ]],
      ["Motors & Control Panels", [
        ["Three-Phase Induction Motors", "video", 21],
        ["DOL & Star-Delta Starters", "video", 24],
        ["Lockout / Tagout Procedure", "pdf", 10],
        ["Fault-Finding Practice", "video", 18],
        ["Panel Wiring Diagram Pack", "pdf", 11],
      ]],
    ],
  ),
  buildCourse(
    "c-5",
    "tailoring-dress-making",
    "Tailoring & Dress Making",
    "Vocational Trades",
    "Pattern drafting, cutting and stitching for shalwar kameez, kurta and western garments, plus running a small tailoring business.",
    "6 months",
    "",
    [
      ["Tools, Fabrics & Measurements", [
        ["Sewing Machine Parts & Care", "video", 13],
        ["Fabric Types and Their Uses", "pdf", 11],
        ["Taking Accurate Body Measurements", "video", 16],
      ]],
      ["Pattern Drafting & Cutting", [
        ["Drafting a Basic Kameez Pattern", "video", 22],
        ["Shalwar & Trouser Patterns", "video", 20],
        ["Cutting Layout Guide", "pdf", 9],
      ]],
      ["Stitching & Finishing", [
        ["Necklines and Collars", "video", 18],
        ["Sleeves, Cuffs & Plackets", "video", 19],
        ["Hand Embroidery Basics", "video", 15],
        ["Costing & Pricing Your Work", "pdf", 10],
      ]],
    ],
  ),
  buildCourse(
    "c-6",
    "computer-operator-it",
    "Computer Operator / IT",
    "Information Technology",
    "Office computing for clerical and data-entry roles: Windows, MS Word, Excel, PowerPoint, email etiquette, typing speed and Urdu InPage.",
    "3 months",
    "",
    [
      ["Computer Fundamentals", [
        ["Hardware, Software & Operating Systems", "video", 14],
        ["File Management in Windows", "video", 12],
        ["Touch Typing Practice Sheet", "pdf", 8],
      ]],
      ["MS Office Essentials", [
        ["MS Word: Letters & Applications", "video", 20],
        ["MS Excel: Formulas & Payroll Sheet", "video", 25],
        ["MS PowerPoint Presentations", "video", 16],
        ["Excel Shortcut Reference", "pdf", 7],
      ]],
      ["Internet & Office Communication", [
        ["Professional Email Writing", "video", 13],
        ["Urdu Typing with InPage", "video", 18],
        ["Cyber Safety Checklist", "pdf", 9],
      ]],
    ],
    "draft",
  ),
];

// ---------------------------------------------------------------- quizzes
export const quizzes: Quiz[] = [
  {
    id: "q-1",
    courseId: "c-1",
    title: "Dispensing & Patient Care",
    passPercent: 60,
    questions: [
      { id: "q-1-1", quizId: "q-1", text: "On a prescription, what does the abbreviation “b.i.d.” mean?", options: ["Once daily", "Twice daily", "Three times daily", "At bedtime"], correctIndex: 1, explanation: "b.i.d. comes from the Latin “bis in die” — twice a day." },
      { id: "q-1-2", quizId: "q-1", text: "At what temperature range should most vaccines and insulin be stored?", options: ["−20 °C to −10 °C", "2 °C to 8 °C", "15 °C to 25 °C", "Room temperature, away from light"], correctIndex: 1, explanation: "The cold chain for most vaccines and insulin is 2–8 °C." },
      { id: "q-1-3", quizId: "q-1", text: "A child weighing 12 kg needs 15 mg/kg of paracetamol. What is the single dose?", options: ["120 mg", "150 mg", "180 mg", "200 mg"], correctIndex: 2, explanation: "12 kg × 15 mg/kg = 180 mg." },
      { id: "q-1-4", quizId: "q-1", text: "Which authority regulates medicines in Pakistan?", options: ["PMDC", "DRAP", "HEC", "PSQCA"], correctIndex: 1, explanation: "The Drug Regulatory Authority of Pakistan (DRAP) regulates medicines." },
      { id: "q-1-5", quizId: "q-1", text: "A patient asks for antibiotics without a prescription. What should you do?", options: ["Give a short 3-day course", "Give the cheapest antibiotic", "Politely refuse and advise seeing a doctor", "Ask a colleague to sell it instead"], correctIndex: 2, explanation: "Antibiotics are prescription-only; misuse drives resistance." },
    ],
  },
  {
    id: "q-2",
    courseId: "c-3",
    title: "Workplace Safety",
    passPercent: 60,
    questions: [
      { id: "q-2-1", quizId: "q-2", text: "In the hierarchy of controls, which is the MOST effective?", options: ["PPE", "Administrative controls", "Elimination", "Engineering controls"], correctIndex: 2, explanation: "Elimination removes the hazard entirely; PPE is the last line of defence." },
      { id: "q-2-2", quizId: "q-2", text: "Which extinguisher is suitable for an electrical (Class E/C) fire?", options: ["Water", "CO₂", "Foam", "Wet chemical"], correctIndex: 1, explanation: "CO₂ does not conduct electricity and leaves no residue." },
      { id: "q-2-3", quizId: "q-2", text: "What does LOTO stand for?", options: ["Lock Out, Tag Out", "Load On, Take Off", "Lift Only, Turn Off", "Leave Open, Turn Over"], correctIndex: 0, explanation: "Lockout/Tagout isolates energy sources before maintenance." },
      { id: "q-2-4", quizId: "q-2", text: "A risk is calculated as:", options: ["Hazard + Exposure", "Likelihood × Severity", "Severity ÷ Frequency", "Cost × Time"], correctIndex: 1, explanation: "Risk = Likelihood × Severity, as used in a risk matrix." },
      { id: "q-2-5", quizId: "q-2", text: "Which colour bin is typically used for infectious hospital waste in Pakistan?", options: ["Blue", "Green", "Yellow", "Black"], correctIndex: 2, explanation: "Yellow containers are used for infectious waste under the Hospital Waste Management Rules." },
    ],
  },
];

// ------------------------------------------------- enrollments + progress
// Seed: [userId, courseId, enrolledAt, % of lessons completed]
const seed: [string, string, string, number][] = [
  ["u-1", "c-1", "2026-09-02T09:00:00Z", 0.8],
  ["u-1", "c-3", "2026-06-15T09:00:00Z", 1],
  ["u-1", "c-2", "2026-11-28T09:00:00Z", 0.35],
  ["u-2", "c-1", "2026-07-01T09:00:00Z", 1],
  ["u-2", "c-5", "2026-10-10T09:00:00Z", 0.35],
  ["u-3", "c-4", "2026-08-21T09:00:00Z", 0.8],
  ["u-3", "c-3", "2026-12-01T09:00:00Z", 0],
  ["u-4", "c-1", "2026-11-03T09:00:00Z", 0.35],
  ["u-5", "c-2", "2026-05-12T09:00:00Z", 1],
  ["u-5", "c-4", "2026-12-08T09:00:00Z", 0],
  ["u-6", "c-5", "2026-09-19T09:00:00Z", 0.8],
  ["u-7", "c-3", "2026-12-10T09:00:00Z", 0.35],
  ["u-8", "c-2", "2026-12-12T09:00:00Z", 0],
];

export const lessonProgress: LessonProgress[] = [];
export const enrollments: Enrollment[] = seed.map(([userId, courseId, enrolledAt, pct], i) => {
  const course = courses.find((c) => c.id === courseId)!;
  const lessons = course.modules.flatMap((m) => m.lessons);
  const done = Math.round(lessons.length * pct);
  lessons.slice(0, done).forEach((l, j) =>
    lessonProgress.push({
      userId,
      lessonId: l.id,
      completedAt: new Date(new Date(enrolledAt).getTime() + (j + 1) * 86400000).toISOString(),
    }),
  );
  const progress = Math.round((done / lessons.length) * 100);
  return {
    id: `e-${i + 1}`,
    userId,
    courseId,
    enrolledAt,
    status: progress === 100 ? "completed" : "active",
    progress,
    completedLessons: done,
    totalLessons: lessons.length,
    lastLessonId: lessons[Math.min(done, lessons.length - 1)].id,
    completedAt: progress === 100 ? lessonProgress[lessonProgress.length - 1].completedAt : undefined,
  };
});

// ---------------------------------------------------------- certificates
export const certificates: Certificate[] = [
  { id: "cert-1", number: "AIMMS-2026-0001", userId: "u-5", courseId: "c-2", issuedAt: "2026-08-30T10:00:00Z", status: "valid" },
  { id: "cert-2", number: "AIMMS-2026-0002", userId: "u-1", courseId: "c-3", issuedAt: "2026-10-04T10:00:00Z", status: "valid" },
  { id: "cert-3", number: "AIMMS-2026-0003", userId: "u-2", courseId: "c-1", issuedAt: "2026-11-15T10:00:00Z", status: "valid" },
];

/** Demo password accepted for every seeded account. */
export const DEMO_PASSWORD = "aimms123";
