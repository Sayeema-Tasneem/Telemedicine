# 🏥 Patient Doctor Appointment App

A comprehensive React Native application for managing patient-doctor appointments with video calling capabilities.

## 🚀 Features

### 👤 Patient Features
- **Book Appointment**: Browse available doctors by specialization and book appointments
- **Patient Details**: Provide illness symptoms, age, and gender during booking
- **My Appointments**: View all scheduled appointments with video call option
- **Prescriptions**: Access all prescriptions from doctors with PDF export functionality
- **Video Calls**: Start Jitsi Meet video calls with doctors

### 👨‍⚕️ Doctor Features
- **Patient Management**: View all patients who booked appointments
- **Video Consultation**: Accept and start video calls with patients
- **Smart Prescription**: Write prescriptions with intelligent medicine suggestions (autocomplete after 2-3 characters)
- **Appointment Status**: Mark appointments as Cancelled, Treatment Done, or Rescheduled
- **Patient Information**: View complete patient details including illness, age, and gender

### 👨‍💼 Admin Features
- **Dashboard Statistics**: View total doctors, patients, appointments, and completed treatments
- **Doctor Management**: Add, edit, and delete doctors
- **Doctor Registration**: Register new doctors with name, PIN, and specialization
- **Specializations**: Support for General, Cardiologist, Dermatologist, Neurologist, Pediatrician, Orthopedic, Gynecologist, and ENT

## 📱 How to Run

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the development server:**
   ```bash
   npm start
   ```

3. **Run on specific platform:**
   - Android: `npm run android`
   - iOS: `npm run ios` (Mac only)
   - Web: `npm run web`

## 🔐 Login Credentials

### Patient
- Register first with Name, Phone, and PIN
- Then login with the same credentials

### Doctor (Pre-registered)
- Name: `Dr Ravi`
- PIN: `1111`

### Admin
- Name: `admin`
- PIN: `admin`

## 🛠️ Tech Stack

- React Native
- Expo
- React Navigation
- Expo Print (PDF export)
- Expo Sharing
- Picker Component

## 📋 Key Functionalities

### Medicine Autocomplete
When doctors type prescriptions, suggestions appear after 2+ characters matching from a comprehensive medicine database.

### Video Calling
Integrated Jitsi Meet for seamless video consultations between patients and doctors.

### PDF Export
Patients can export their prescriptions as PDF documents for offline viewing and sharing.

### Status Management
Doctors can efficiently manage appointment status:
- ✅ Treatment Done
- ❌ Cancelled
- 🔄 Rescheduled

## 🎨 UI Features

- Clean, modern interface with card-based design
- Color-coded buttons and status indicators
- Responsive layout for all screen sizes
- Smooth navigation with Home and Logout buttons on all dashboards

## 📝 Notes

- All data is stored in-memory (resets on app restart)
- For production use, integrate with a backend database
- Jitsi Meet integration placeholder - implement real video calling as needed

## 🤝 Support

For issues or questions, please check the code comments or contact the development team.

---
Made with ❤️ for better healthcare management
