// Lazy-loaded app data - separated to improve load time
let _medicines = null;
let _specializations = null;
let _defaultDoctors = null;
let _defaultPharmacies = null;

export const getMedicines = () => {
  if (_medicines) return _medicines;
  _medicines = [
  "Paracetamol",
  "Ibuprofen",
  "Amoxicillin",
  "Cetirizine",
  "Azithromycin",
  "Metformin",
  "Omeprazole",
  "Aspirin",
  "Doxycycline",
  "Ciprofloxacin",
  "Losartan",
  "Amlodipine",
  "Montelukast",
  "Prednisone",
  "Levothyroxine",
  "Acetaminophen",
  "Naproxen",
  "Diclofenac",
  "Amoxicillin-Clavulanate",
  "Clarithromycin",
  "Erythromycin",
  "Levofloxacin",
  "Cephalexin",
  "Ranitidine",
  "Pantoprazole",
  "Atorvastatin",
  "Simvastatin",
  "Lisinopril",
  "Enalapril",
  "Hydrochlorothiazide",
  "Furosemide",
  "Spironolactone",
  "Salbutamol",
  "Budesonide",
  "Fluticasone",
  "Loratadine",
  "Fexofenadine",
  "Diphenhydramine",
  "Insulin Glargine",
  "Insulin Lispro",
  "Glimepiride",
  "Gliclazide",
  "Pioglitazone",
  "Sitagliptin",
  "Warfarin",
  "Clopidogrel",
  "Rivaroxaban",
  "Digoxin",
  "Carvedilol",
  "Bisoprolol",
  "Propranolol",
  "Alprazolam",
  "Diazepam",
  "Sertraline",
  "Escitalopram",
  "Amitriptyline",
  "Gabapentin",
  "Pregabalin",
  "Tramadol",
  "Morphine",
  "Codeine",
  "Ondansetron",
  "Domperidone",
  "Metoclopramide",
  "Loperamide",
  "Lactulose",
  "Bisacodyl",
  "Ferrous Sulfate",
  "Folic Acid",
  "Vitamin B12",
  "Vitamin D3",
  "Calcium Carbonate",
  "Zinc Sulfate",
  "Multivitamin",
  "Telmisartan",
  "Olmesartan",
  "Valsartan",
  "Ramipril",
  "Perindopril",
  "Diltiazem",
  "Verapamil",
  "Nifedipine",
  "Rosuvastatin",
  "Ezetimibe",
  "Fenofibrate",
  "Gemfibrozil"
];
  return _medicines;
};

export const getSpecializations = () => {
  if (_specializations) return _specializations;
  _specializations = ["General", "Cardiologist", "Dermatologist", "Orthopedic", "Pediatrician", "Neurologist", "Gynecologist", "ENT", "Diabetologist", "Ophthalmologist", "Other"];
  return _specializations;
};

export const getDefaultDoctors = () => {
  if (_defaultDoctors) return _defaultDoctors;
  _defaultDoctors = [
  { id: 1, name: "Dr Ramesh Kumar", pin: "1111", specialization: "General", gender: "Male", availability: ["09:00", "10:00", "11:00", "14:00"], fee: 0, rating: 4.2, experienceYears: 15, onEmergencyDuty: true },
  { id: 2, name: "Dr Priya Sharma", pin: "2222", specialization: "Cardiologist", gender: "Female", availability: ["10:00", "11:30", "15:00"], fee: 500, rating: 4.7, experienceYears: 12 },
  { id: 3, name: "Dr Ankit Verma", pin: "3333", specialization: "Dermatologist", gender: "Male", availability: ["08:30", "10:30", "14:30"], fee: 400, rating: 4.5, experienceYears: 8 },
  { id: 4, name: "Dr Sunita Reddy", pin: "4444", specialization: "Pediatrician", gender: "Female", availability: ["09:30", "11:00", "16:00"], fee: 350, rating: 4.8, experienceYears: 10 },
  { id: 5, name: "Dr Vijay Singh", pin: "5555", specialization: "Orthopedic", gender: "Male", availability: ["10:00", "12:00", "17:00"], fee: 600, rating: 4.6, experienceYears: 18 },
  { id: 6, name: "Dr Kavita Nair", pin: "6666", specialization: "Gynecologist", gender: "Female", availability: ["08:00", "11:00", "15:00"], fee: 450, rating: 4.7, experienceYears: 14 },
  { id: 7, name: "Dr Rajesh Gupta", pin: "7777", specialization: "ENT", gender: "Male", availability: ["09:00", "12:30", "16:30"], fee: 400, rating: 4.4, experienceYears: 11 },
  { id: 8, name: "Dr Deepa Menon", pin: "8888", specialization: "Neurologist", gender: "Female", availability: ["10:30", "14:00", "17:30"], fee: 700, rating: 4.9, experienceYears: 20, isEmergencyDoctor: true },
  { id: 9, name: "Dr Meera Iyer", pin: "1111", specialization: "Ophthalmologist", gender: "Female", availability: ["09:00", "10:00", "14:00", "15:30"], fee: 300, rating: 4.5, experienceYears: 10 },
  { id: 10, name: "Dr Amit Patel", pin: "1111", specialization: "Diabetologist", gender: "Male", availability: ["08:00", "11:30", "15:30"], fee: 500, rating: 4.6, experienceYears: 13 },
  { id: 11, name: "Dr Lakshmi Rao", pin: "1111", specialization: "General", gender: "Female", availability: ["07:30", "09:30", "13:00"], fee: 0, rating: 4.3, experienceYears: 8, onEmergencyDuty: true, isEmergencyDoctor: true },
  { id: 12, name: "Dr Suresh Joshi", pin: "1111", specialization: "Cardiologist", gender: "Male", availability: ["11:00", "14:00", "16:00"], fee: 550, rating: 4.7, experienceYears: 16 },
  { id: 13, name: "Dr Anita Kulkarni", pin: "1111", specialization: "Dermatologist", gender: "Female", availability: ["09:00", "12:00", "15:00"], fee: 380, rating: 4.4, experienceYears: 7 },
  { id: 14, name: "Dr Manoj Kumar", pin: "1111", specialization: "Pediatrician", gender: "Male", availability: ["08:30", "10:30", "14:00"], fee: 320, rating: 4.6, experienceYears: 9 },
  { id: 15, name: "Dr Pooja Desai", pin: "1111", specialization: "Orthopedic", gender: "Female", availability: ["10:30", "13:00", "16:30"], fee: 580, rating: 4.5, experienceYears: 15 },
  { id: 16, name: "Dr Arun Nair", pin: "1111", specialization: "Gynecologist", gender: "Male", availability: ["09:00", "12:00", "15:30"], fee: 420, rating: 4.4, experienceYears: 11 },
  { id: 17, name: "Dr Shalini Iyer", pin: "1111", specialization: "ENT", gender: "Female", availability: ["08:00", "11:00", "14:30"], fee: 390, rating: 4.5, experienceYears: 10 },
  { id: 18, name: "Dr Karthik Reddy", pin: "1111", specialization: "Neurologist", gender: "Male", availability: ["10:00", "13:30", "17:00"], fee: 680, rating: 4.8, experienceYears: 19 },
  { id: 19, name: "Dr Nisha Sharma", pin: "1111", specialization: "General", gender: "Female", availability: ["08:00", "10:00", "13:00", "16:00"], fee: 0, rating: 4.1, experienceYears: 6, onEmergencyDuty: true, isEmergencyDoctor: true },
  { id: 20, name: "Dr Ravi Kumar", pin: "1111", specialization: "Diabetologist", gender: "Male", availability: ["09:30", "12:30", "16:00"], fee: 480, rating: 4.5, experienceYears: 12 },
  { id: 21, name: "Dr Divya Singh", pin: "1111", specialization: "Cardiologist", gender: "Female", availability: ["10:00", "13:00", "16:30"], fee: 520, rating: 4.6, experienceYears: 14 },
  { id: 22, name: "Dr Prakash Gupta", pin: "1111", specialization: "Dermatologist", gender: "Male", availability: ["09:30", "11:30", "15:30"], fee: 410, rating: 4.3, experienceYears: 8 },
  { id: 23, name: "Dr Swati Menon", pin: "1111", specialization: "Pediatrician", gender: "Female", availability: ["08:00", "10:00", "14:30"], fee: 340, rating: 4.7, experienceYears: 11 },
  { id: 24, name: "Dr Harish Rao", pin: "1111", specialization: "Orthopedic", gender: "Male", availability: ["11:00", "14:00", "17:30"], fee: 620, rating: 4.7, experienceYears: 17 },
  { id: 25, name: "Dr Ajay Bhatt", pin: "1111", specialization: "Ophthalmologist", gender: "Male", availability: ["10:00", "12:00", "16:00"], fee: 280, rating: 4.4, experienceYears: 9 },
  { id: 26, name: "Dr Sneha Kulkarni", pin: "1111", specialization: "Ophthalmologist", gender: "Female", availability: ["08:30", "10:30", "13:30"], fee: 320, rating: 4.6, experienceYears: 12 },
];
  return _defaultDoctors;
};

export const getDefaultPharmacies = () => {
  if (_defaultPharmacies) return _defaultPharmacies;
  _defaultPharmacies = [
  {
    id: 1,
    name: "PM Shri Medical Bangalore",
    village: "Bangalore",
    district: "Bangalore Urban",
    openTime: "08:00 AM",
    closeTime: "08:00 PM",
    collectionDays: "Monday to Saturday",
    availableMedicines: ["Paracetamol", "Metformin", "Amlodipine", "Losartan", "Atorvastatin", "Omeprazole", "Aspirin", "Cetirizine", "Levothyroxine", "Lisinopril", "Insulin Glargine", "Salbutamol", "Vitamin D3", "Calcium Carbonate", "Folic Acid"]
  },
  {
    id: 2,
    name: "PM Shri Medical Mysore",
    village: "Mysore",
    district: "Mysore",
    openTime: "08:30 AM",
    closeTime: "07:30 PM",
    collectionDays: "Monday to Saturday",
    availableMedicines: ["Paracetamol", "Ibuprofen", "Amoxicillin", "Azithromycin", "Metformin", "Amlodipine", "Omeprazole", "Cetirizine", "Atorvastatin", "Losartan", "Insulin Glargine", "Levothyroxine", "Aspirin", "Vitamin B12", "Ferrous Sulfate"]
  },
  {
    id: 3,
    name: "PM Shri Medical Hubli",
    village: "Hubli",
    district: "Dharwad",
    openTime: "09:00 AM",
    closeTime: "07:00 PM",
    collectionDays: "Monday to Saturday",
    availableMedicines: ["Paracetamol", "Metformin", "Amlodipine", "Omeprazole", "Cetirizine", "Azithromycin", "Losartan", "Atorvastatin", "Aspirin", "Insulin Glargine", "Levothyroxine", "Salbutamol", "Calcium Carbonate", "Vitamin D3", "Folic Acid"]
  },
  {
    id: 4,
    name: "PM Shri Medical Mangalore",
    village: "Mangalore",
    district: "Dakshina Kannada",
    openTime: "08:00 AM",
    closeTime: "08:00 PM",
    collectionDays: "All days",
    availableMedicines: ["Paracetamol", "Ibuprofen", "Amoxicillin", "Metformin", "Amlodipine", "Omeprazole", "Cetirizine", "Azithromycin", "Losartan", "Atorvastatin", "Aspirin", "Insulin Glargine", "Levothyroxine", "Vitamin B12", "Ferrous Sulfate"]
  },
  {
    id: 5,
    name: "PM Shri Medical Belgaum",
    village: "Belgaum",
    district: "Belgaum",
    openTime: "09:00 AM",
    closeTime: "06:00 PM",
    collectionDays: "Monday to Friday",
    availableMedicines: ["Paracetamol", "Metformin", "Amlodipine", "Omeprazole", "Cetirizine", "Losartan", "Atorvastatin", "Aspirin", "Levothyroxine", "Insulin Glargine", "Salbutamol", "Calcium Carbonate", "Vitamin D3"]
  },
  {
    id: 6,
    name: "PM Shri Medical Tumkur",
    village: "Tumkur",
    district: "Tumkur",
    openTime: "08:30 AM",
    closeTime: "07:00 PM",
    collectionDays: "Monday to Saturday",
    availableMedicines: ["Paracetamol", "Ibuprofen", "Metformin", "Amlodipine", "Omeprazole", "Cetirizine", "Azithromycin", "Losartan", "Atorvastatin", "Aspirin", "Insulin Glargine", "Levothyroxine", "Ferrous Sulfate", "Folic Acid"]
  },
  {
    id: 7,
    name: "PM Shri Medical Shimoga",
    village: "Shimoga",
    district: "Shimoga",
    openTime: "09:00 AM",
    closeTime: "06:30 PM",
    collectionDays: "Monday to Saturday",
    availableMedicines: ["Paracetamol", "Metformin", "Amlodipine", "Omeprazole", "Cetirizine", "Losartan", "Atorvastatin", "Aspirin", "Levothyroxine", "Insulin Glargine", "Calcium Carbonate", "Vitamin D3"]
  }
];
  return _defaultPharmacies;
};

export const getSymptomsToSpecialization = () => [
  {
    spec: "Cardiologist",
    symptoms: ["chest pain", "heart pain", "shortness of breath", "breathlessness", "palpitations", "irregular heartbeat", "heart palpitations", "chest tightness", "bp", "blood pressure", "hypertension", "high bp", "low bp", "cardiac", "heart", "angina", "arrhythmia", "shoulder pain", "arm pain", "sweating", "sweat", "nausea", "dizziness", "fatigue", "cholesterol"],
  },
  {
    spec: "Dermatologist",
    symptoms: ["skin rash", "rash", "acne", "pimples", "skin allergy", "allergy", "itching", "itchy", "eczema", "psoriasis", "skin infection", "fungal", "moles", "warts", "scars", "dry skin", "hives", "urticaria"],
  },
  {
    spec: "Orthopedic",
    symptoms: ["bone pain", "joint pain", "back pain", "knee pain", "fracture", "sprain", "arthritis", "osteoarthritis", "muscle pain", "stiffness", "swelling", "injury", "ligament", "tendon", "hip pain", "shoulder pain", "neck pain", "spondylitis"],
  },
  {
    spec: "Pediatrician",
    symptoms: ["child fever", "baby fever", "infant", "vaccination", "child cough", "child cold", "growth", "development", "baby rash", "child vomiting", "diarrhea in child", "ear infection in child", "throat infection in child"],
  },
  {
    spec: "Neurologist",
    symptoms: ["headache", "migraine", "seizure", "epilepsy", "stroke", "paralysis", "numbness", "tingling", "tremor", "parkinson", "memory loss", "confusion", "nerve pain", "neuropathy", "vertigo", "balance problem"],
  },
  {
    spec: "Gynecologist",
    symptoms: ["pregnancy", "menstrual", "period pain", "irregular periods", "pelvic pain", "ovarian", "uterus", "vaginal discharge", "menopause", "pcod", "pcos", "endometriosis", "fibroids"],
  },
  {
    spec: "ENT",
    symptoms: ["ear pain", "hearing loss", "tinnitus", "sore throat", "throat pain", "nose block", "nasal congestion", "sinusitis", "tonsillitis", "voice hoarseness", "snoring", "sleep apnea", "ear discharge"],
  },
  {
    spec: "Diabetologist",
    symptoms: ["diabetes", "diabetic", "sugar", "high sugar", "blood sugar", "glucose", "frequent urination", "thirst", "excessive thirst", "weight loss", "blurred vision", "insulin", "hypoglycemia", "hyperglycemia", "diabeties", "diabetis"],
  },
  {
    spec: "Ophthalmologist",
    symptoms: ["eye pain", "vision problem", "blurred vision", "red eye", "eye infection", "cataract", "glaucoma", "dry eyes", "watery eyes", "eye discharge", "floaters", "double vision"],
  },
  {
    spec: "General",
    symptoms: ["fever", "cough", "cold", "flu", "body pain", "weakness", "fatigue", "vomiting", "diarrhea", "stomach pain", "indigestion", "jaundice", "jandice", "yellow eyes", "liver", "hepatitis", "abdominal pain"],
  },
];
