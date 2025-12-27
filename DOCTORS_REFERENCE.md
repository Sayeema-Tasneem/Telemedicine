# Patient Doctor App - Doctors Reference

## Core Doctors (Pre-loaded)

All doctors use **PIN: 1111** for login in the doctor dashboard.

| Doctor Name | Role | PIN | Specialization |
|---|---|---|---|
| Dr Ravi Kumar | Doctor | 1111 | General |
| Dr Arjun Singh | Doctor | 1111 | Cardiologist |
| Dr Priya Sharma | Doctor | 1111 | Dermatologist |
| Dr Vikram Patel | Doctor | 1111 | Neurologist |
| Dr Anjali Verma | Doctor | 1111 | Pediatrician |
| Dr Rajesh Gupta | Doctor | 1111 | Orthopedic |
| Dr Neha Desai | Doctor | 1111 | Gynecologist |
| Dr Suresh Nair | Doctor | 1111 | ENT |
| Dr Meera Iyer | Doctor | 1111 | Ophthalmologist |

## Additional Doctors (Auto-generated with Multiple Specializations)

Each specialization has 3 doctors for better recommendations:

### General (2 doctors)
- Dr Ravi Kumar - Rating: 4.6★, Experience: 12 yrs
- Dr Preethi Nair - Rating: 4.4★, Experience: 8 yrs

### Cardiologist (3 doctors)
- Dr Arjun Singh - Rating: 4.8★, Experience: 15 yrs ⭐ (Top Recommended)
- Dr Kavya Rao - Rating: 4.7★, Experience: 11 yrs
- Dr Manish Jain - Rating: 4.6★, Experience: 13 yrs

### Dermatologist (3 doctors)
- Dr Priya Sharma - Rating: 4.5★, Experience: 9 yrs
- Dr Sunita Kulkarni - Rating: 4.3★, Experience: 7 yrs
- Dr Imran Khan - Rating: 4.4★, Experience: 10 yrs

### Neurologist (3 doctors)
- Dr Vikram Patel - Rating: 4.7★, Experience: 14 yrs
- Dr Rakesh Menon - Rating: 4.6★, Experience: 12 yrs
- Dr Savita Dixit - Rating: 4.8★, Experience: 16 yrs ⭐ (Top Recommended)

### Pediatrician (3 doctors)
- Dr Anjali Verma - Rating: 4.6★, Experience: 10 yrs
- Dr Kiran Joshi - Rating: 4.5★, Experience: 9 yrs
- Dr Shweta Bansal - Rating: 4.7★, Experience: 11 yrs

### Orthopedic (3 doctors)
- Dr Rajesh Gupta - Rating: 4.5★, Experience: 13 yrs
- Dr Rohit Malhotra - Rating: 4.4★, Experience: 9 yrs
- Dr Pooja Sinha - Rating: 4.6★, Experience: 12 yrs

### Gynecologist (3 doctors)
- Dr Neha Desai - Rating: 4.7★, Experience: 12 yrs
- Dr Aarti Kulkarni - Rating: 4.5★, Experience: 10 yrs
- Dr Ritu Chopra - Rating: 4.8★, Experience: 14 yrs ⭐ (Top Recommended)

### ENT (3 doctors)
- Dr Suresh Nair - Rating: 4.4★, Experience: 9 yrs
- Dr Vinod Shetty - Rating: 4.3★, Experience: 8 yrs
- Dr Ananya Mukherjee - Rating: 4.6★, Experience: 11 yrs

### Ophthalmologist (3 doctors)
- Dr Meera Iyer - Rating: 4.5★, Experience: 10 yrs
- Dr Ajay Bhatt - Rating: 4.4★, Experience: 9 yrs
- Dr Sneha Kulkarni - Rating: 4.6★, Experience: 12 yrs

---

## How to Access in App

### Admin Dashboard
- **Login:** Select "Admin" role, Username: `admin`, PIN: `1111`
- **View Doctors:** Go to Admin Dashboard → "Doctor Management" section shows all pre-loaded doctors
- **Add/Edit:** Click "+ Add New Doctor" to add more doctors or Edit button to modify existing ones
- **Fields visible:** Name, Specialization, Gender, Rating, Experience, Fee, Available Slots, PIN

### Patient View
- **Book Appointment:** Select "Patient" role → "Book Appointment" → Enter symptoms
- **Smart Suggestions:** Based on symptoms, the app shows:
  - **Top Recommended Doctor** (highest rated for that specialization)
  - **Other Suggested Doctors** (same specialization, ranked by rating → experience → fee)
  - **Other Available Doctors** (all remaining specializations)
- **Close Matches:** Shows other specializations that partially match symptoms with scores

### Doctor Dashboard
- **Login:** Select "Doctor" role, enter doctor name (e.g., "Dr Arjun Singh"), PIN: `1111`
- **View Appointments:** See all appointments assigned to that doctor
- **Actions:** Accept/reject appointments, add prescription, mark treatment as done
- **Video Call:** Start video consultation with patient via Jitsi Meet

---

## Key Features

✅ **Intelligent Doctor Suggestion** - Matches patient symptoms to best specialization
✅ **Multiple Doctors per Specialization** - Enables ranking by rating + experience
✅ **Pre-loaded Defaults** - All 26 doctors auto-load; data persists via AsyncStorage
✅ **Rating & Experience** - Used to rank and recommend top doctors
✅ **Slot Management** - Disable slots when full; avoid double-booking
✅ **Admin Management** - Add, edit, delete doctors with all details
✅ **Appointment Tracking** - Patients see bookings; doctors manage appointments
✅ **Video Consultation** - Start Jitsi Meet calls from appointment view
✅ **Multi-language** - English, Hindi, Kannada support

---

## Test Scenarios

### Scenario 1: Cardiac Emergency
1. Patient login → Book Appointment
2. Enter symptoms: "chest pain, sweating, shortness of breath"
3. Continue → See **Dr Arjun Singh** (4.8★, 15 yrs) as Top Recommended
4. Select and book → Confirm date/time

### Scenario 2: Skin Issue
1. Patient login → Book Appointment
2. Enter symptoms: "skin rash, itching, pimples"
3. Continue → See **Dr Priya Sharma** recommended with other dermatologists
4. Compare ratings and fees → Select preferred doctor

### Scenario 3: Admin Management
1. Admin login (admin / 1111)
2. View all 26 doctors in "Doctor Management"
3. Edit Dr Arjun Singh → Change rating to 4.9, fee to 600
4. Save → Changes persist in AsyncStorage

---

## Notes

- All doctors use PIN **1111**
- Admin uses name **admin** and PIN **1111**
- Data persists automatically; clears only when AsyncStorage is manually wiped
- Defaults always load within 5 seconds even if storage is slow
- Patient phone validation: 10 digits, starts with 6/7/8/9
