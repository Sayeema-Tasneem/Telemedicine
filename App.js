import AsyncStorage from "@react-native-async-storage/async-storage";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Picker } from "@react-native-picker/picker";
import Constants from "expo-constants";
import { useEffect, useState } from "react";
import {
    Alert,
    Modal, Platform, SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import { getDefaultDoctors, getDefaultPharmacies, getMedicines, getSymptomsToSpecialization } from "./appData";
import { getTranslations } from "./translations";

const STORAGE_KEYS = {
  doctors: "PDA_doctors",
  appointments: "PDA_appointments",
  patient: "PDA_patient",
  pharmacies: "PDA_pharmacies",
  missedCount: "PDA_missedCount",
  emergencyDoctor: "PDA_emergencyDoctor",
};

function MainApp() {
  // Get heavy modules on demand (lazy)
  const getNotifications = () => require("expo-notifications");
  const getPrint = () => require("expo-print");
  const getSharing = () => require("expo-sharing");
  const getWebBrowser = () => require("expo-web-browser");
  // App state
  const [screen, setScreen] = useState("login");
  const [role, setRole] = useState("patient");
  const [loginData, setLoginData] = useState({});
  const [lang, setLang] = useState("en");
  const [patientReg, setPatientReg] = useState(null);
  const [doctors, setDoctors] = useState(getDefaultDoctors());
  const [appointments, setAppointments] = useState([]);
  const [currentDoctor, setCurrentDoctor] = useState(null);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [booking, setBooking] = useState({});
  const [bookingStep, setBookingStep] = useState("details");
  const [suggestedSpecialization, setSuggestedSpecialization] = useState(null);
  const [prescriptionText, setPrescriptionText] = useState("");
  const [patientView, setPatientView] = useState("main");
  const [doctorView, setDoctorView] = useState("appointments");
  const [currentAppointmentIndex, setCurrentAppointmentIndex] = useState(null);
  const [specScores, setSpecScores] = useState([]);
  const [pharmacies, setPharmacies] = useState(getDefaultPharmacies());
  const [prescriptionItems, setPrescriptionItems] = useState([]);
  const [bloodTestRequired, setBloodTestRequired] = useState(false);
  const [selectedBloodTests, setSelectedBloodTests] = useState([]);
  const [imagingNotes, setImagingNotes] = useState("");
  const [bloodTestBookings, setBloodTestBookings] = useState([]);
  const [patientMissedCount, setPatientMissedCount] = useState({});
  const [bloodTestDate, setBloodTestDate] = useState(new Date());

  // Admin panel state
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null);
  const [doctorForm, setDoctorForm] = useState({});
  const [errors, setErrors] = useState({});
  // Defer persistence writes until AsyncStorage hydration completes
  const [storageLoaded, setStorageLoaded] = useState(false);
  const [slotPickerVisible, setSlotPickerVisible] = useState(false);
  const [slotPickerTime, setSlotPickerTime] = useState(null);
  const [emergencyDoctor, setEmergencyDoctor] = useState(null);
  const [emergencyDoctorForm, setEmergencyDoctorForm] = useState({});
  const [isEditingEmergency, setIsEditingEmergency] = useState(false);
  const [appReady, setAppReady] = useState(true);
  const [serverBookedSlots, setServerBookedSlots] = useState([]);

  const t = (key) => (getTranslations()[lang] || {})[key] || key;
  const tr = (key, params = {}) => {
    const s = t(key);
    return String(s).replace(/\{(\w+)\}/g, (_, k) => (params[k] ?? `{${k}}`));
  };

  // Server bookings config helpers
  const pickBookingsUrl = () => {
    const extra = Constants?.expoConfig?.extra || Constants?.manifest?.extra || {};
    const base = extra.BOOKINGS_API_URL;
    const androidEmu = extra.BOOKINGS_API_URL_ANDROID_EMULATOR || 'http://10.0.2.2:4000/bookings';
    const iosSim = extra.BOOKINGS_API_URL_IOS_SIMULATOR || 'http://localhost:4000/bookings';
    const lan = extra.BOOKINGS_API_URL_LAN || base;
    const prod = extra.BOOKINGS_API_URL_PROD || base;
    const useProd = extra.USE_BOOKINGS_PROD === true || !__DEV__;
    const chosen = useProd ? prod : (Platform.OS === 'android' ? androidEmu : Platform.OS === 'ios' ? iosSim : lan || base);
    return chosen || '';
  };

  const toDateKey = (dateObj) => {
    const d = new Date(dateObj);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  // Common blood test types for quick selection
  const BLOOD_TEST_TYPES = [
    "Normal Blood Test (CBC)",
    "Diabetes (FBS/HbA1c)",
    "Thyroid (TSH/T3/T4)",
    "Lipid Profile",
    "Liver Function Test (LFT)",
    "Kidney Function Test (KFT)",
    "Vitamin D",
    "Vitamin B12",
    "Iron Profile",
    "Urine Routine"
  ];

  const isValidPhone = (phone) => /^[6-9]\d{9}$/.test((phone || "").trim());

  const getSuggestedSpecialization = (symptomText) => {
    const text = (symptomText || "").toLowerCase();
    if (!text) return null;
    const mappings = getSymptomsToSpecialization();
    let best = null;
    mappings.forEach(({ spec, symptoms }) => {
      const score = (symptoms || []).reduce(
        (acc, keyword) => acc + (text.includes((keyword || "").toLowerCase()) ? 1 : 0),
        0
      );
      if (score > 0 && (!best || score > best.score)) {
        best = { spec, score };
      }
    });
    return best ? best.spec : null;
  };

  // Compute specialization match scores for UI ranking
  function computeSpecScores(symptomText) {
    const text = (symptomText || "").toLowerCase();
    const mappings = getSymptomsToSpecialization();
    return mappings
      .map(({ spec, symptoms }) => {
        const score = (symptoms || []).reduce(
          (acc, keyword) => acc + (text.includes((keyword || "").toLowerCase()) ? 1 : 0),
          0
        );
        return { spec, score };
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score);
  }

  // helper to format time as HH:MM
  const formatTime = (dateObj) => {
    const d = new Date(dateObj);
    const h = `${d.getHours()}`.padStart(2, '0');
    const m = `${d.getMinutes()}`.padStart(2, '0');
    return `${h}:${m}`;
  };

  const parseAvailability = (text) =>
    (text || "")
      .split(",")
      .map(s => s.trim())
      .filter(Boolean);

  const bookingsForSlot = (doctorName, slot, dateValue, appts) => {
    if (!slot || !dateValue) return false;
    const dateObj = new Date(dateValue);
    const dayKey = dateObj.toDateString();
    return (appts || appointments).some(a =>
      a.doctor === doctorName &&
      a.slot === slot &&
      a.datetime &&
      new Date(a.datetime).toDateString() === dayKey &&
      a.status !== "Cancelled"
    );
  };

  // Check if slot time has passed for the given date
  const isSlotInPast = (slot, dateValue) => {
    if (!slot || !dateValue) return false;
    const now = new Date();
    const selectedDate = new Date(dateValue);
    const [hours, minutes] = slot.split(':').map(Number);
    selectedDate.setHours(hours, minutes, 0, 0);
    return selectedDate < now;
  };

  // Check if video call is available (within 15 min before to 1 hr after appointment)
  const isVideoCallAvailable = (appointmentDateTime) => {
    if (!appointmentDateTime) return false;
    const now = new Date();
    const apptTime = new Date(appointmentDateTime);
    const diffMs = now - apptTime;
    const fifteenMinBefore = -15 * 60 * 1000;
    const oneHourAfter = 60 * 60 * 1000;
    return diffMs >= fifteenMinBefore && diffMs <= oneHourAfter;
  };

  // Unified check for whether a video call is available for an appointment
  // - For Scheduled/Accepted: available from 15 minutes before to 1 hour after scheduled time
  // - For Emergency: available immediately and disabled after 15 minutes from creation
  const canVideoCallAppointment = (appointment) => {
    if (!appointment) return false;
    const { status, datetime } = appointment;
    if (!datetime) return false;
    const now = new Date();
    const apptTime = new Date(datetime);
    if (status === "Emergency") {
      const expiresAt = new Date(apptTime.getTime() + 15 * 60 * 1000);
      return now <= expiresAt; // immediate until +15min
    }
    // default scheduled logic
    return isVideoCallAvailable(datetime);
  };

  // Get available slots: hourly from 7 AM to 10 PM for doctors, show 3-4 slots
  const getAvailableSlots = (doctorName, selectedDate, allSlots = null) => {
    const now = new Date();
    const selectedDateObj = selectedDate ? new Date(selectedDate) : new Date();
    const isToday = selectedDateObj.toDateString() === now.toDateString();

    if (allSlots) {
      // For blood tests or fixed slots
      return allSlots.filter(slot => {
        const [hours, minutes] = (slot || '').split(':').map(Number);
        if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return false;
        if (hours >= 22) return false;
        if (isToday) {
          const slotTime = new Date();
          slotTime.setHours(hours, minutes, 0, 0);
          return slotTime > now;
        }
        return true;
      }).slice(0, 4); // Limit to 4 slots
    }

    // For doctors: generate hourly slots (show 3-4 available)
    const slots = [];
    for (let hour = 7; hour < 22; hour++) { // 7 AM to 10 PM
      const slot = `${hour.toString().padStart(2, '0')}:00`;
      // Check if slot is in past for today
      if (isToday) {
        const slotTime = new Date();
        slotTime.setHours(hour, 0, 0, 0);
        if (slotTime <= now) continue;
      }
      const isBooked = bookingsForSlot(doctorName, slot, selectedDate, appointments);
      slots.push({ time: slot, booked: isBooked });
      if (slots.length >= 4) break; // Limit to 4 slots
    }
    return slots;
  };

  // Helper to get all slots for a doctor (including booked ones for display)
  const getAllSlotsWithStatus = (doctorName, selectedDate) => {
    const now = new Date();
    const selectedDateObj = selectedDate ? new Date(selectedDate) : new Date();
    const isToday = selectedDateObj.toDateString() === now.toDateString();

    const allSlots = [];
    for (let hour = 7; hour < 22; hour++) { // 7 AM to 10 PM
      const slot = `${hour.toString().padStart(2, '0')}:00`;
      // Check if slot is in past for today
      if (isToday) {
        const slotTime = new Date();
        slotTime.setHours(hour, 0, 0, 0);
        if (slotTime <= now) continue;
      }
      const isBooked = bookingsForSlot(doctorName, slot, selectedDate, appointments);
      allSlots.push({ time: slot, booked: isBooked });
    }
    return allSlots;
  };

  // Fetch booked slots from server whenever doctor/date changes
  useEffect(() => {
    (async () => {
      try {
        if (!selectedDoctor || !booking?.date) {
          setServerBookedSlots([]);
          return;
        }
        const base = pickBookingsUrl();
        if (!base) {
          setServerBookedSlots([]);
          return;
        }
        const dateKey = toDateKey(booking.date);
        const url = `${base}/slots?doctorId=${encodeURIComponent(selectedDoctor.id)}&date=${encodeURIComponent(dateKey)}`;
        const res = await fetch(url);
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.ok && Array.isArray(data.slots)) {
          setServerBookedSlots(data.slots);
        } else {
          setServerBookedSlots([]);
        }
      } catch (e) {
        setServerBookedSlots([]);
      }
    })();
  }, [selectedDoctor, booking?.date]);

  // Rank doctors: free first, then by fee ascending, rating desc, experience desc
  const rankDoctors = (list = []) => {
    return [...list].sort((a, b) => {
      const feeA = Number(a.fee) || 0;
      const feeB = Number(b.fee) || 0;
      if (feeA === 0 && feeB !== 0) return -1;
      if (feeB === 0 && feeA !== 0) return 1;
      if (feeA !== feeB) return feeA - feeB;
      const ratingA = Number(a.rating) || 0;
      const ratingB = Number(b.rating) || 0;
      if (ratingA !== ratingB) return ratingB - ratingA;
      const expA = Number(a.experienceYears) || 0;
      const expB = Number(b.experienceYears) || 0;
      if (expA !== expB) return expB - expA;
      return (a.name || "").localeCompare(b.name || "");
    });
  };

  // Suggest doctors with free option first (max 3)
  const suggestDoctorsWithFree = (list = []) => {
    if (!Array.isArray(list)) return [];
    const ranked = rankDoctors(list);
    const freeDoc = ranked.find(d => (Number(d.fee) || 0) === 0);
    const paid = ranked.filter(d => (Number(d.fee) || 0) > 0);
    const result = [];
    if (freeDoc) result.push(freeDoc);
    if (paid.length > 0) result.push(paid[0]);
    if (paid.length > 1) result.push(paid[1]);
    return result;
  };

  // Check if it's emergency only time (10 PM to 6:59 AM)
  const isEmergencyOnlyTime = () => {
    const now = new Date();
    const currentHour = now.getHours();
    // Night time: 22:00 (10 PM) to 06:59 (6:59 AM)
    // Day time: 07:00 (7 AM) to 21:59 (9:59 PM)
    return currentHour >= 22 || currentHour < 7;
  };

  // Generate random lab technician details for home blood test
  const generateLabTechnician = (village) => {
    const techNames = [
      "Rajesh Kumar", "Priya Sharma", "Amit Patel", "Sunita Reddy", "Vijay Singh",
      "Kavita Nair", "Ramesh Joshi", "Anita Kulkarni", "Suresh Rao", "Deepa Menon"
    ];
    const name = techNames[Math.floor(Math.random() * techNames.length)];
    const phone = `9${Math.floor(Math.random() * 900000000 + 100000000)}`;
    return {
      name,
      phone,
      hospital: `Govt Hospital ${village}`
    };
  };

  // Generate random lab details for lab blood test
  const generateLabDetails = (village) => {
    const labNames = [
      "Diagnostic Center", "PathLab", "Medico Labs", "HealthCare Diagnostics", "CityLab"
    ];
    const labName = `${labNames[Math.floor(Math.random() * labNames.length)]} - ${village}`;
    const price = [150, 200, 250, 300, 350][Math.floor(Math.random() * 5)];
    return {
      name: labName,
      price,
      location: `Near ${village} Main Road`
    };
  };

  // Initialize app and load persisted data
  useEffect(() => {
    // Defer heavy initialization to avoid blocking UI
    const timer = setTimeout(() => {
      (async () => {
        try {
          // Load from storage first
          const [savedDoctors, savedAppointments, savedPatient, savedPharmacies, savedMissedCount, savedEmergencyDoctor] = await Promise.all([
            AsyncStorage.getItem(STORAGE_KEYS.doctors),
            AsyncStorage.getItem(STORAGE_KEYS.appointments),
            AsyncStorage.getItem(STORAGE_KEYS.patient),
            AsyncStorage.getItem(STORAGE_KEYS.pharmacies),
            AsyncStorage.getItem(STORAGE_KEYS.missedCount),
            AsyncStorage.getItem(STORAGE_KEYS.emergencyDoctor),
          ]);

          let loadedDoctors = false;
          if (savedDoctors) {
            try {
              const parsed = JSON.parse(savedDoctors);
              if (Array.isArray(parsed) && parsed.length > 0) {
                setDoctors(parsed);
                loadedDoctors = true;
              }
            } catch (e) {
              console.warn('Failed to parse doctors');
            }
          }
          
          // Only set defaults if nothing was loaded
          if (!loadedDoctors) {
            setDoctors(getDefaultDoctors());
          }
          
          if (savedAppointments) {
            try {
              const parsed = JSON.parse(savedAppointments);
              if (Array.isArray(parsed)) setAppointments(parsed);
            } catch (e) {}
          }
          
          if (savedPatient) {
            try {
              const parsed = JSON.parse(savedPatient);
              if (parsed && typeof parsed === 'object') setPatientReg(parsed);
            } catch (e) {}
          }
          
          let loadedPharmacies = false;
          if (savedPharmacies) {
            try {
              const parsed = JSON.parse(savedPharmacies);
              if (Array.isArray(parsed) && parsed.length > 0) {
                setPharmacies(parsed);
                loadedPharmacies = true;
              }
            } catch (e) {}
          }
          
          // Only set defaults if nothing was loaded
          if (!loadedPharmacies) {
            setPharmacies(getDefaultPharmacies());
          }
          
          if (savedMissedCount) {
            try {
              const parsed = JSON.parse(savedMissedCount);
              if (parsed && typeof parsed === 'object') setPatientMissedCount(parsed);
            } catch (e) {}
          }
          
          if (savedEmergencyDoctor) {
            try {
              const parsed = JSON.parse(savedEmergencyDoctor);
              if (parsed && typeof parsed === 'object') setEmergencyDoctor(parsed);
            } catch (e) {}
          }

          setStorageLoaded(true);
        } catch (err) {
          console.warn('AsyncStorage load failed:', err);
          // Set defaults on error
          setDoctors(getDefaultDoctors());
          setPharmacies(getDefaultPharmacies());
          setStorageLoaded(true);
        }
      })();
    }, 100); // Small delay to avoid blocking UI
  }, []);

  // persist data
  useEffect(() => {
    if (!storageLoaded) return;
    AsyncStorage.setItem(STORAGE_KEYS.doctors, JSON.stringify(doctors)).catch(() => {});
  }, [storageLoaded, doctors]);

  useEffect(() => {
    if (!storageLoaded) return;
    AsyncStorage.setItem(STORAGE_KEYS.appointments, JSON.stringify(appointments)).catch(() => {});
  }, [storageLoaded, appointments]);

  useEffect(() => {
    if (!storageLoaded || !patientReg) return;
    AsyncStorage.setItem(STORAGE_KEYS.patient, JSON.stringify(patientReg)).catch(() => {});
  }, [storageLoaded, patientReg]);

  useEffect(() => {
    if (!storageLoaded) return;
    AsyncStorage.setItem(STORAGE_KEYS.pharmacies, JSON.stringify(pharmacies)).catch(() => {});
  }, [storageLoaded, pharmacies]);

  useEffect(() => {
    if (!storageLoaded) return;
    AsyncStorage.setItem(STORAGE_KEYS.missedCount, JSON.stringify(patientMissedCount)).catch(() => {});
  }, [storageLoaded, patientMissedCount]);

  useEffect(() => {
    if (!storageLoaded || !emergencyDoctor) return;
    AsyncStorage.setItem(STORAGE_KEYS.emergencyDoctor, JSON.stringify(emergencyDoctor)).catch(() => {});
  }, [storageLoaded, emergencyDoctor]);

  // Video call reminder popup check - runs every minute
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      
      // Check all appointments
      appointments.forEach(apt => {
        if (!apt.datetime || apt.status === "Cancelled" || apt.videoCallReminderShown) return;
        
        const apptTime = new Date(apt.datetime);
        const minutesUntil = (apptTime - now) / 60000; // Convert ms to minutes
        
        // Show reminder 15 minutes before
        if (minutesUntil > 14.5 && minutesUntil < 15.5) {
          const isPatient = (patientReg?.phone === apt.patientPhone || patientReg?.name === apt.patient);
          const isDoctor = (currentDoctor?.name === apt.doctor);
          
          if (isPatient || isDoctor) {
            const role = isPatient ? 'Patient' : 'Doctor';
            const otherParty = isPatient ? apt.doctor : apt.patient;
            
            Alert.alert(
              '📞 Join Video Call?',
              `Your video call with ${otherParty} starts in 15 minutes at ${apptTime.toLocaleTimeString()}.\n\nTap "Join Now" to start the call.`,
              [
                { text: 'Join Now', onPress: () => startVideoCall(apt.id) },
                { text: 'Later', style: 'cancel' }
              ]
            );
            
            // Mark reminder as shown so we don't repeat
            const updated = appointments.map(a => 
              a.id === apt.id ? { ...a, videoCallReminderShown: true } : a
            );
            setAppointments(updated);
          }
        }
      });
    }, 60000); // Check every 60 seconds
    
    return () => clearInterval(interval);
  }, [appointments, patientReg, currentDoctor]);

  useEffect(() => {
    if (patientReg) {
      setBooking(b => ({
        ...b,
        name: b.name || patientReg.name,
        phone: b.phone || patientReg.phone,
        village: b.village || patientReg.village || "",
      }));
    }
  }, [patientReg]);
  
  function logout() {
    setScreen("login");
    setCurrentDoctor(null);
    setSelectedDoctor(null);
    setPatientView("main");
    setDoctorView("appointments");
    setLoginData({});
    setBooking({});
    setBookingStep("details");
    setSuggestedSpecialization(null);
  }

  function goHome() {
    setSelectedDoctor(null);
    setPatientView("main");
    setDoctorView("appointments");
    setCurrentAppointmentIndex(null);
    setPrescriptionText("");
    setBookingStep("details");
    setSuggestedSpecialization(null);
    setBooking({});
  }

  function startVideoCall(appointmentId) {
    const room = `PatientDoctorApp-${appointmentId}`;
    const url = `https://meet.jit.si/${room}`;
    getWebBrowser().openBrowserAsync(url);
  }

  function handleLogin() {
    if (role === "patient") {
      if (!isValidPhone(loginData.phone)) return alert("Enter valid 10-digit phone starting with 6/7/8/9");
      if (!patientReg) return alert("Please register first");
      if (
        loginData.phone === patientReg.phone &&
        loginData.pin === patientReg.pin
      ) {
        setScreen("patient");
      } else alert("Wrong details");
    }

    if (role === "doctor") {
      const d = doctors.find(
        x => x.name === loginData.name && x.pin === loginData.pin
      );
      if (!d) return alert("Doctor not found");
      setCurrentDoctor(d);
      setScreen("doctor");
    }

    if (role === "admin") {
      const nameOk = (loginData.name || "").trim().toLowerCase() === "admin";
      const pinOk = (loginData.pin || "").trim() === "1111";
      if (nameOk && pinOk) {
        setScreen("admin");
      } else alert("Wrong admin login");
    }
  }

  async function exportPrescription(appointment) {
    const now = new Date();
    const prescDate = appointment?.prescriptionDate;
    const prescTime = appointment?.prescriptionTime;
    const timestamp = prescDate && prescTime ? `${prescDate} at ${prescTime}` : now.toLocaleString();
    const doctorName = appointment?.doctorName || appointment?.doctor || 'N/A';
    const text = appointment?.prescription || '';
    const testsList = (appointment?.bloodTestRequired && Array.isArray(appointment?.bloodTestTypes) && appointment.bloodTestTypes.length > 0)
      ? `<ul>${appointment.bloodTestTypes.map(t => `<li>${t}</li>`).join('')}</ul>`
      : '<em>None</em>';
    const imaging = (appointment?.imagingNotes || '').trim();
    const imagingHtml = imaging ? imaging : '<em>None</em>';
    const booking = bloodTestBookings.find(b => b.appointmentId === appointment?.id);
    const bookingHtml = booking
      ? (booking.type === 'home'
          ? `<p><strong>Blood Test Booking:</strong> Home Collection</p>
             <p>Slot: ${booking.slot}</p>
             <p>Lab Technician: ${booking.technicianName} (${booking.technicianPhone})</p>
             <p>Hospital: ${booking.hospital}</p>`
          : `<p><strong>Blood Test Booking:</strong> Lab Visit</p>
             <p>Lab: ${booking.labName}</p>
             <p>Location: ${booking.labLocation}</p>
             <p>Slot: ${booking.slot}</p>
             <p>Price: ₹${booking.labPrice}</p>`)
      : '<em>No blood test booking yet</em>';
    const file = await getPrint().printToFileAsync({
      html: `
        <h2>Prescription</h2>
        <p><strong>Doctor:</strong> Dr. ${doctorName}</p>
        <p><strong>Date & Time:</strong> ${timestamp}</p>
        <hr />
        <p>${text}</p>
        <hr />
        <h3>🩸 Blood Tests Required</h3>
        ${testsList}
        <h3>🧲 Imaging / Scanning Notes</h3>
        <p>${imagingHtml}</p>
        <h3>📅 Blood Test Booking</h3>
        ${bookingHtml}
      `,
    });
    await getSharing().shareAsync(file.uri);
  }

  /* ---------------- SPLASH SCREEN ---------------- */
  
  if (!appReady || doctors.length === 0 || pharmacies.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ fontSize: 24, fontWeight: '600', color: '#4A90E2' }}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  /* ---------------- LOGIN ---------------- */

  if (screen === "login") {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loginCardCompact}>
          <Text style={styles.loginTitle}>Welcome 👋</Text>

          {/* Role selector */}
          <View style={styles.simpleRoleRow}>
            {['patient','doctor','admin'].map(r => (
              <TouchableOpacity key={r} style={[styles.simpleRoleBtn, role === r && styles.simpleRoleBtnActive]} onPress={() => setRole(r)}>
                <Text style={role === r ? styles.simpleRoleTextActive : styles.simpleRoleText}>{r}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Language selector (small pill) */}
          <View style={styles.languageRowCompact}>
            {[
              { code: 'en', label: 'EN' },
              { code: 'hi', label: 'हि' },
              { code: 'kn', label: 'ಕ' },
            ].map(opt => (
              <TouchableOpacity
                key={opt.code}
                style={[styles.langPill, lang === opt.code && styles.langPillActive]}
                onPress={() => setLang(opt.code)}
              >
                <Text style={lang === opt.code ? styles.langPillTextActive : styles.langPillText}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Name */}
          <TextInput
            style={styles.input}
            placeholder={t("name")}
            value={loginData.name}
            onChangeText={t1 => setLoginData({ ...loginData, name: t1 })}
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="name"
          />
          {role === 'admin' ? (
            <Text style={styles.hintText}>{t("helperAdminName")}</Text>
          ) : (
            <Text style={styles.hintText}>{t("helperName")}</Text>
          )}

          {/* Phone for patient only */}
          {role === 'patient' && (
            <>
              <TextInput
                style={styles.input}
                placeholder={t("phone")}
                keyboardType="phone-pad"
                value={loginData.phone}
                onChangeText={t1 => setLoginData({ ...loginData, phone: t1 })}
                textContentType="telephoneNumber"
              />
              <Text style={styles.hintText}>{t("helperPhone")}</Text>
            </>
          )}

          {/* Password / PIN */}
          <TextInput
            style={styles.input}
            placeholder={role === 'admin' ? t("password") : t("pin")}
            secureTextEntry={role !== 'admin'}
            autoCapitalize="none"
            autoCorrect={false}
            textContentType={role === 'admin' ? 'none' : 'oneTimeCode'}
            autoComplete={role === 'admin' ? 'off' : 'sms-otp'}
            maxLength={role === 'admin' ? 4 : 4}
            keyboardType={role === 'admin' ? 'number-pad' : 'number-pad'}
            value={loginData.pin}
            onChangeText={t1 => setLoginData({ ...loginData, pin: t1 })}
          />
          {role === 'admin' ? (
            <Text style={styles.hintText}>{t("helperAdminPin")}</Text>
          ) : (
            <Text style={styles.hintText}>{t("helperPin")}</Text>
          )}

          <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin}>
            <Text style={styles.primaryBtnText}>{t("login")}</Text>
          </TouchableOpacity>

          {role === "patient" && (
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => {
                    if (!loginData.name || !loginData.phone || !loginData.pin) {
                      Alert.alert("Error", "Fill all details");
                      return;
                    }
                    if (!isValidPhone(loginData.phone)) {
                      Alert.alert("Error", "Phone must be 10 digits starting with 6/7/8/9");
                      return;
                    }
                    if (!/^\d{4}$/.test(loginData.pin)) {
                      Alert.alert("Error", "PIN must be 4 digits");
                      return;
                    }
                    setPatientReg({ ...loginData, phone: loginData.phone.trim() });
                    setBooking(b => ({ ...b, name: loginData.name, phone: loginData.phone.trim() }));
                    Alert.alert("Success", "Registered successfully");
              }}
            >
              <Text style={styles.secondaryBtnText}>{t("register")}</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>
    );
  }

  /* ---------------- PATIENT ---------------- */

  if (screen === "patient") {
    const myName = patientReg?.name || booking.name;
    const myPhone = patientReg?.phone || booking.phone;
    const myAppointments = appointments.filter(a => a.patient === myName || a.patientPhone === myPhone);
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.headerPatient}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerIcon}>👤</Text>
            <View>
              <Text style={styles.headerTitle}>Patient Dashboard</Text>
              <Text style={styles.headerSubtitle}>Welcome, {myName || 'Guest'}</Text>
            </View>
          </View>
          <View style={styles.headerButtons}>
            <View style={styles.languagePicker}>
              <TouchableOpacity onPress={() => setLang('en')} style={[styles.langBtn, lang === 'en' && styles.langBtnActive]}>
                <Text style={lang === 'en' ? styles.langBtnTextActive : styles.langBtnText}>EN</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setLang('hi')} style={[styles.langBtn, lang === 'hi' && styles.langBtnActive]}>
                <Text style={lang === 'hi' ? styles.langBtnTextActive : styles.langBtnText}>HI</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setLang('kn')} style={[styles.langBtn, lang === 'kn' && styles.langBtnActive]}>
                <Text style={lang === 'kn' ? styles.langBtnTextActive : styles.langBtnText}>KN</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.homeButton} onPress={goHome}>
              <Text style={styles.homeButtonText}>🏠 Home</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
              <Text style={styles.logoutBtnText}>{t('logout')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {patientView === "main" && (
          <ScrollView>
            <TouchableOpacity
              style={styles.menuCard}
              onPress={() => {
                setPatientView("book");
                setBookingStep("details");
                setSelectedDoctor(null);
              }}
            >
              <Text style={styles.menuIcon}>📅</Text>
              <Text style={styles.menuTitle}>{t('bookAppointment')}</Text>
              <Text style={styles.menuSubtitle}>{t('bookAppointmentSubtitle')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuCard}
              onPress={() => setPatientView("appointments")}
            >
              <Text style={styles.menuIcon}>📋</Text>
              <Text style={styles.menuTitle}>{t('myAppointments')}</Text>
              <Text style={styles.menuSubtitle}>{t('myAppointmentsSubtitle')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuCard}
              onPress={() => setPatientView("prescriptions")}
            >
              <Text style={styles.menuIcon}>💊</Text>
              <Text style={styles.menuTitle}>{t('myPrescriptions')}</Text>
              <Text style={styles.menuSubtitle}>{t('myPrescriptionsSubtitle')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuCard}
              onPress={() => setPatientView("past")}
            >
              <Text style={styles.menuIcon}>📜</Text>
              <Text style={styles.menuTitle}>{t('pastAppointments')}</Text>
              <Text style={styles.menuSubtitle}>{t('pastAppointmentsSubtitle')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuCard}
              onPress={() => setPatientView("ambulance")}
            >
              <Text style={styles.menuIcon}>🚑</Text>
              <Text style={styles.menuTitle}>{t('bookAmbulance') || 'Book Ambulance'}</Text>
              <Text style={styles.menuSubtitle}>{t('emergencyAmbulanceService') || 'Emergency ambulance service'}</Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {patientView === "book" && bookingStep === "details" && (
          <ScrollView>
            <View style={styles.bookingForm}>
              <Text style={styles.sectionTitle}>Appointment Details</Text>

              <Text style={styles.label}>Full Name</Text>
              <TextInput
                style={styles.input}
                placeholder="Your name"
                value={booking.name || ''}
                onChangeText={t => setBooking({ ...booking, name: t })}
              />

              <Text style={styles.label}>Age</Text>
              <TextInput
                style={styles.input}
                placeholder="Your age"
                keyboardType="numeric"
                value={booking.age || ''}
                onChangeText={t => setBooking({ ...booking, age: t })}
              />

              <Text style={styles.label}>Gender</Text>
              <View style={styles.genderContainer}>
                {["Male", "Female", "Other"].map(g => (
                  <TouchableOpacity
                    key={g}
                    style={[styles.genderButton, booking.gender === g && styles.genderSelected]}
                    onPress={() => setBooking({ ...booking, gender: g })}
                  >
                    <Text style={booking.gender === g ? styles.genderTextSelected : styles.genderText}>{g}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Phone</Text>
              <TextInput
                style={styles.input}
                placeholder="10-digit phone"
                keyboardType="phone-pad"
                value={booking.phone || ''}
                onChangeText={t => setBooking({ ...booking, phone: t })}
              />

              <Text style={styles.label}>{t('place')}</Text>
              <TextInput
                style={styles.input}
                placeholder={t('enterPlaceExample')}
                value={booking.village || ''}
                onChangeText={t => setBooking({ ...booking, village: t })}
              />

              <Text style={styles.label}>Symptoms</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., chest pain, fever, headache, skin rash, etc."
                multiline
                value={booking.symptoms || ''}
                onChangeText={t => setBooking({ ...booking, symptoms: t })}
              />

              <TouchableOpacity
                style={styles.confirmButton}
                onPress={() => {
                  if (!booking.name || !booking.age || !booking.gender || !booking.phone || !booking.symptoms) {
                    Alert.alert("Error", "Please fill all fields before continuing");
                    return;
                  }
                  if (!isValidPhone(booking.phone)) {
                    Alert.alert("Error", "Phone must be 10 digits starting with 6/7/8/9");
                    return;
                  }
                  const spec = getSuggestedSpecialization(booking.symptoms);
                  setSuggestedSpecialization(spec);
                  const scores = computeSpecScores(booking.symptoms);
                  setSpecScores(scores);
                  // Don't auto-select; show suggested + all available doctors
                  setSelectedDoctor(null);
                  setBookingStep("selectDoctor");
                }}
              >
                <Text style={styles.confirmButtonText}>Continue & Suggest Doctor</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}

        {patientView === "book" && bookingStep === "selectDoctor" && !selectedDoctor && (
          <ScrollView style={styles.scrollContainer}>
            <View style={styles.doctorSelectionContainer}>
              {/* Emergency Booking - Available 24/7 */}
              <View style={styles.emergencyOnlyCard}>
                <Text style={styles.emergencyOnlyIcon}>{isEmergencyOnlyTime() ? '🌙' : '🚨'}</Text>
                <Text style={styles.emergencyOnlyTitle}>{isEmergencyOnlyTime() ? 'Night Hours (10:00 PM - 6:59 AM)' : 'Emergency Booking'}</Text>
                <Text style={styles.emergencyOnlySubtitle}>{isEmergencyOnlyTime() ? 'Only emergency consultation available during night hours.' : 'Get immediate consultation with an emergency doctor (24/7 available)'}</Text>
                <TouchableOpacity 
                  style={styles.emergencyOnlyButton}
                  onPress={() => {
                    // Confirm emergency booking first
                    Alert.alert(
                      "Confirm Emergency Booking",
                      "Do you want to confirm the emergency booking and join video call?",
                      [
                        { text: "No", style: "cancel" },
                        { text: "Yes", onPress: () => {
                          const emergencyDoctors = doctors.filter(d => d.isEmergencyDoctor === true);
                          if (emergencyDoctors.length === 0) {
                            Alert.alert("No Emergency Doctors", "No emergency doctors are currently available. Please call emergency services.");
                            return;
                          }

                          const rankedEmergency = rankDoctors(emergencyDoctors);
                          const topDoctor = rankedEmergency[0];

                          const now = new Date();
                          const emergencyAppointment = {
                            id: Date.now(),
                            doctor: topDoctor.name,
                            doctorId: topDoctor.id,
                            doctorFee: topDoctor.fee || 0,
                            patient: patientReg?.name || "Emergency Patient",
                            patientPhone: patientReg?.phone || "",
                            patientVillage: patientReg?.village || "",
                            status: "Emergency",
                            prescription: "",
                            prescriptionItems: [],
                            symptoms: booking.symptoms || "Emergency Consultation",
                            age: booking.age || patientReg?.age || "",
                            gender: booking.gender || patientReg?.gender || "",
                            datetime: now.toISOString(),
                            slot: now.toTimeString().slice(0, 5),
                            videoCallAccess: true,
                          };
                          setAppointments([...appointments, emergencyAppointment]);

                          // Immediate notification to patient device
                          getNotifications().scheduleNotificationAsync({
                            content: {
                              title: "Emergency Appointment Ready",
                              body: `With ${topDoctor.name}. You can join the video call now.`,
                            },
                            trigger: null,
                          });

                          // SMS removed; relying on in-app alert below

                          Alert.alert(
                            tr('emergencyBookedTitle'),
                            tr('emergencyBookedBody', {
                              doctor: topDoctor.name,
                              specialization: topDoctor.specialization,
                              appointmentId: emergencyAppointment.id,
                              timeStr: tr('immediate'),
                            }),
                            [{ text: t('ok'), onPress: () => setPatientView('appointments') }]
                          );
                        }}
                      ]
                    );
                  }}
                  >
                    <Text style={styles.emergencyOnlyButtonText}>🚨 Book Emergency Doctor Now</Text>
                  </TouchableOpacity>
              </View>
              
              {/* Normal Booking info card removed per request */}
              
              {!isEmergencyOnlyTime() && suggestedSpecialization ? (
                <>
                  {/* Suggested Doctors Section Header */}
                  <View style={styles.sectionHeader}>
                    <View style={styles.sectionIconContainer}>
                      <Text style={styles.sectionIcon}>💡</Text>
                    </View>
                    <View style={styles.sectionHeaderText}>
                      <Text style={styles.sectionTitleNew}>Suggested Doctors</Text>
                      <Text style={styles.sectionSubtitle}>Best for {suggestedSpecialization}</Text>
                    </View>
                  </View>
                  
                  {doctors.filter(d => d.specialization === suggestedSpecialization && !d.isEmergencyDoctor).length > 0 && (() => {
                    const suggested = suggestDoctorsWithFree(doctors.filter(d => d.specialization === suggestedSpecialization && !d.isEmergencyDoctor));
                    if (suggested.length === 0) return null;
                    const top = suggested[0];
                    const rest = suggested.slice(1);
                    return (
                      <>
                        {/* Top Recommended Doctor */}
                        <View style={styles.topMatchCard} key={top.id}>
                          <View style={styles.topMatchBadge}>
                            <Text style={styles.topMatchBadgeText}>⭐ TOP MATCH</Text>
                          </View>
                          <Text style={styles.topMatchDoctorName}>{top.name}</Text>
                          <Text style={styles.topMatchSpecialty}>{top.specialization}</Text>
                          
                          <View style={styles.doctorInfoGrid}>
                            <View style={styles.doctorInfoItem}>
                              <Text style={styles.doctorInfoIcon}>⭐</Text>
                              <Text style={styles.doctorInfoValue}>{top.rating}</Text>
                              <Text style={styles.doctorInfoLabel}>Rating</Text>
                            </View>
                            <View style={styles.doctorInfoItem}>
                              <Text style={styles.doctorInfoIcon}>📅</Text>
                              <Text style={styles.doctorInfoValue}>{top.experienceYears}</Text>
                              <Text style={styles.doctorInfoLabel}>Yrs Exp</Text>
                            </View>
                            <View style={styles.doctorInfoItem}>
                              <Text style={styles.doctorInfoIcon}>👤</Text>
                              <Text style={styles.doctorInfoValue}>{top.gender}</Text>
                              <Text style={styles.doctorInfoLabel}>Gender</Text>
                            </View>
                            <View style={styles.doctorInfoItem}>
                              <Text style={styles.doctorInfoIcon}>💰</Text>
                              <Text style={styles.doctorInfoValue}>{top.fee ? `₹${top.fee}` : 'Free'}</Text>
                              <Text style={styles.doctorInfoLabel}>Fee</Text>
                            </View>
                          </View>
                          
                          {/* Available Slots section removed per request */}
                          
                          <TouchableOpacity style={styles.bookTopMatchButton} onPress={() => setSelectedDoctor(top)}>
                            <Text style={styles.bookTopMatchButtonText}>Book Appointment</Text>
                          </TouchableOpacity>
                        </View>

                        {/* Other suggested doctors */}
                        {rest.length > 0 && (
                          <>
                            <Text style={styles.subsectionTitle}>Other {top.specialization}s</Text>
                            {rest.map(d => (
                              <TouchableOpacity key={d.id} style={styles.doctorCardImproved} onPress={() => setSelectedDoctor(d)}>
                                <View style={styles.doctorCardHeader}>
                                  <View style={styles.doctorCardLeft}>
                                    <Text style={styles.doctorCardName}>{d.name}</Text>
                                    <Text style={styles.doctorCardSpecialty}>{d.specialization}</Text>
                                  </View>
                                  <View style={styles.doctorCardRating}>
                                    <Text style={styles.doctorCardRatingValue}>⭐ {d.rating}</Text>
                                  </View>
                                </View>
                                <View style={styles.doctorCardDetails}>
                                  <Text style={styles.doctorCardDetail}>📅 {d.experienceYears} yrs exp</Text>
                                  <Text style={styles.doctorCardDetail}>💰 {d.fee ? `₹${d.fee}` : 'Free'}</Text>
                                </View>
                                <View style={styles.doctorCardFooter}>
                                  <Text style={styles.tapToBookText}>→ Tap to book</Text>
                                </View>
                              </TouchableOpacity>
                            ))}
                          </>
                        )}
                      </>
                    );
                  })()}

                  {/* Emergency Option card removed per request */}
                </>
              ) : !isEmergencyOnlyTime() ? (
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitleNew}>📋 Browse Doctors</Text>
                </View>
              ) : null}

              {/* Other specializations */}
              {!isEmergencyOnlyTime() && suggestedSpecialization && doctors.filter(d => d.specialization !== suggestedSpecialization && !d.isEmergencyDoctor).length > 0 && (
                <>
                  <View style={[styles.sectionHeader, {marginTop: 24}]}>
                    <View style={styles.sectionIconContainer}>
                      <Text style={styles.sectionIcon}>🔍</Text>
                    </View>
                    <View style={styles.sectionHeaderText}>
                      <Text style={styles.sectionTitleNew}>Other Specializations</Text>
                      <Text style={styles.sectionSubtitle}>Browse all available doctors</Text>
                    </View>
                  </View>
                  {doctors.filter(d => d.specialization !== suggestedSpecialization && !d.isEmergencyDoctor).map(d => (
                    <TouchableOpacity key={d.id} style={styles.doctorCardImproved} onPress={() => setSelectedDoctor(d)}>
                      <View style={styles.doctorCardHeader}>
                        <View style={styles.doctorCardLeft}>
                          <Text style={styles.doctorCardName}>{d.name}</Text>
                          <Text style={styles.doctorCardSpecialty}>{d.specialization}</Text>
                        </View>
                        <View style={styles.doctorCardRating}>
                          <Text style={styles.doctorCardRatingValue}>⭐ {d.rating}</Text>
                        </View>
                      </View>
                      <View style={styles.doctorCardDetails}>
                        <Text style={styles.doctorCardDetail}>📅 {d.experienceYears} yrs exp</Text>
                        <Text style={styles.doctorCardDetail}>💰 {d.fee ? `₹${d.fee}` : 'Free'}</Text>
                      </View>
                      <View style={styles.doctorCardFooter}>
                        <Text style={styles.tapToBookText}>→ Tap to book</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </>
              )}

              <TouchableOpacity style={styles.backButton} onPress={() => { setBookingStep("details"); setSelectedDoctor(null); }}>
                <Text style={styles.backButtonText}>← Back to details</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}

        {patientView === "book" && bookingStep === "selectDoctor" && selectedDoctor && (
          <ScrollView>
            <View style={styles.bookingForm}>
              {/* Doctor Card */}
              <View style={[styles.doctorCard, {borderColor: '#4299e1', borderWidth: 2, backgroundColor: '#ebf8ff', marginBottom: 16}]}>
                <Text style={styles.doctorName}>👨‍⚕️ {selectedDoctor.name}</Text>
                <Text style={[styles.doctorSpecialty, {color: '#2c5aa0', fontWeight: 'bold', marginBottom: 8}]}>{selectedDoctor.specialization}</Text>
                
                <View style={{backgroundColor: '#fff', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 6, marginVertical: 8}}>
                  <Text style={[styles.doctorSpecialty, {marginBottom: 4}]}>⭐ Rating: {selectedDoctor.rating || 'N/A'} | 📅 Experience: {selectedDoctor.experienceYears || 'N/A'} years</Text>
                  <Text style={[styles.doctorSpecialty, {marginBottom: 4}]}>👤 Gender: {selectedDoctor.gender || 'N/A'}</Text>
                  <Text style={[styles.doctorSpecialty, {marginBottom: 0}]}>💰 Consultation Fee: {selectedDoctor.fee ? `₹${selectedDoctor.fee}` : 'Free'}</Text>
                </View>
                
                {suggestedSpecialization && (
                  <Text style={[styles.doctorSpecialty, {backgroundColor: '#c6f6d5', paddingVertical: 4, paddingHorizontal: 8, borderRadius: 4, color: '#22543d', fontSize: 13}]}>
                    ✓ Suggested for {suggestedSpecialization}
                  </Text>
                )}
              </View>

              {/* Patient Summary */}
              <View style={{backgroundColor: '#f7fafc', borderRadius: 8, padding: 12, marginBottom: 16}}>
                <Text style={[styles.label, {marginTop: 0}]}>👤 Patient Information</Text>
                <View style={{backgroundColor: '#fff', borderRadius: 6, padding: 10, marginTop: 8}}>
                  <Text style={[styles.appointmentDetail, {marginBottom: 6}]}>Name: {booking.name}</Text>
                  <Text style={[styles.appointmentDetail, {marginBottom: 6}]}>Gender: {booking.gender}</Text>
                  <Text style={[styles.appointmentDetail, {marginBottom: 6}]}>Age: {booking.age} years</Text>
                  <Text style={[styles.appointmentDetail, {marginBottom: 6}]}>Phone: {booking.phone}</Text>
                  <Text style={[styles.appointmentDetail, {marginBottom: 0}]}>Symptoms: {booking.symptoms}</Text>
                </View>
              </View>

              {/* Date & Slot Selection */}
              <View style={{backgroundColor: '#f7fafc', borderRadius: 8, padding: 12, marginBottom: 16}}>
                <Text style={[styles.label, {marginTop: 0}]}>📅 Select Appointment Date & Slot</Text>
                
                <Text style={[styles.label, {fontSize: 13, marginTop: 12}]}>Choose Date:</Text>
                <DateTimePicker
                  value={booking.date || new Date()}
                  mode="date"
                  display="default"
                  onChange={(e, date) => {
                    if (date) setBooking({ ...booking, date });
                  }}
                />

                {selectedDoctor.availability?.length > 0 && (() => {
                  const availableSlots = getAvailableSlots(selectedDoctor.name, booking.date);
                  
                  if (availableSlots.length === 0) {
                    return (
                      <View style={{backgroundColor: '#fff5f5', padding: 12, borderRadius: 8, marginTop: 14}}>
                        <Text style={{color: '#c53030', fontWeight: '600', marginBottom: 4}}>⚠️ No slots available</Text>
                        <Text style={{color: '#742a2a', fontSize: 13}}>All slots for today are past or after 10 PM. Please select a future date or use emergency option.</Text>
                      </View>
                    );
                  }
                  
                  return (
                    <>
                      <Text style={[styles.label, {fontSize: 13, marginTop: 14}]}>Available Time Slots:</Text>
                      <View style={styles.availabilityRow}>
                        {availableSlots.map((slotObj) => {
                          const slot = slotObj.time;
                          const isBookedLocal = slotObj.booked;
                          const isBookedServer = serverBookedSlots.includes(slot);
                          const isPast = isSlotInPast(slot, booking.date);
                          const isDisabled = isBookedLocal || isBookedServer || isPast;
                          return (
                            <TouchableOpacity
                              key={slot}
                              style={[styles.slotChip, booking.time === slot && styles.slotChipActive, isDisabled && styles.slotChipDisabled]}
                              onPress={() => !isDisabled && setBooking({ ...booking, time: slot })}
                              disabled={isDisabled}
                            >
                              <Text style={booking.time === slot ? styles.slotChipTextActive : styles.slotChipText}>
                                {slot}{(isBookedLocal || isBookedServer || isPast) ? " ✗" : ""}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      <Text style={{fontSize: 11, color: '#718096', marginTop: 6}}>💡 Hourly slots 7 AM - 10 PM. Booked slots are disabled</Text>
                    </>
                  );
                })()}

                {booking.date && booking.time && (
                  <View style={{backgroundColor: '#c6f6d5', borderRadius: 6, padding: 10, marginTop: 12}}>
                    <Text style={{color: '#22543d', fontWeight: 'bold', fontSize: 13}}>
                      ✓ Selected: {new Date(booking.date).toDateString()} at {booking.time}
                    </Text>
                  </View>
                )}
              </View>

              {/* Confirm Button */}

              <TouchableOpacity
                style={styles.confirmButton}
                onPress={async () => {
                  if (!booking.date || !booking.time) {
                    Alert.alert("Error", "Please choose date & time");
                    return;
                  }
                  if (!booking.name || !booking.age || !booking.gender || !booking.phone) {
                    Alert.alert("Error", "Missing patient details. Go back and fill them.");
                    return;
                  }
                  if (!isValidPhone(booking.phone)) {
                    Alert.alert("Error", "Phone must be 10 digits starting with 6/7/8/9");
                    return;
                  }

                  const appointmentDate = new Date(booking.date);
                  const [h, m] = booking.time.split(":");
                  appointmentDate.setHours(parseInt(h, 10));
                  appointmentDate.setMinutes(parseInt(m, 10));

                  // Check server state first
                  if (serverBookedSlots.includes(booking.time)) {
                    Alert.alert("Slot full", "Please choose another slot/time");
                    return;
                  }

                  // Try to create booking on server to guarantee uniqueness across devices
                  try {
                    const base = pickBookingsUrl();
                    if (base) {
                      const payload = {
                        doctorId: selectedDoctor.id,
                        doctorName: selectedDoctor.name,
                        date: toDateKey(appointmentDate),
                        slot: booking.time,
                        status: 'Scheduled',
                        patientName: booking.name || patientReg?.name,
                        patientPhone: booking.phone,
                      };
                      const res = await fetch(base, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload),
                      });
                      const data = await res.json().catch(() => ({}));
                      if (res.status === 409 || data?.error === 'slot-taken') {
                        Alert.alert("Slot full", "Another patient has already booked this slot. Please choose another time.");
                        // Refresh server slots
                        const url = `${base}/slots?doctorId=${encodeURIComponent(selectedDoctor.id)}&date=${encodeURIComponent(toDateKey(appointmentDate))}`;
                        const r2 = await fetch(url);
                        const d2 = await r2.json().catch(() => ({}));
                        if (r2.ok && d2?.ok && Array.isArray(d2.slots)) setServerBookedSlots(d2.slots);
                        return;
                      }
                      if (!res.ok || !data?.ok) {
                        // If server failed, fall back to local conflict check
                        if (bookingsForSlot(selectedDoctor.name, booking.time, appointmentDate, appointments)) {
                          Alert.alert("Slot full", "Please choose another slot/time");
                          return;
                        }
                      }
                    }
                  } catch (e) {
                    // Network failure -> rely on local check
                    if (bookingsForSlot(selectedDoctor.name, booking.time, appointmentDate, appointments)) {
                      Alert.alert("Slot full", "Please choose another slot/time");
                      return;
                    }
                  }

                  setAppointments([
                    ...appointments,
                    {
                      id: Date.now(),
                      doctor: selectedDoctor.name,
                      doctorId: selectedDoctor.id,
                      doctorFee: selectedDoctor.fee || 0,
                      patient: booking.name || patientReg?.name,
                      patientPhone: booking.phone,
                      patientVillage: booking.village,
                      status: "Scheduled",
                      prescription: "",
                      prescriptionItems: [],
                      symptoms: booking.symptoms,
                      age: booking.age,
                      gender: booking.gender,
                      datetime: appointmentDate.toISOString(),
                      slot: booking.time,
                    },
                  ]);

                  getNotifications().scheduleNotificationAsync({
                    content: {
                      title: "Appointment Booked",
                      body: `With ${selectedDoctor.name} at ${booking.time}`,
                    },
                    trigger: null,
                  });

                  const reminder = new Date(appointmentDate.getTime() - 15 * 60 * 1000);
                  if (reminder > new Date()) {
                    getNotifications().scheduleNotificationAsync({
                      content: {
                        title: "Reminder",
                        body: "Your appointment is in 15 minutes",
                      },
                      trigger: reminder,
                    });
                  }

                  // Localized alert popup instead of SMS
                  Alert.alert(
                    tr('appointmentBookedTitle'),
                    tr('appointmentBookedBody', { doctor: selectedDoctor.name, time: booking.time })
                  );
                  setSelectedDoctor(null);
                  setBooking({ name: booking.name, phone: booking.phone, village: booking.village, symptoms: "", age: booking.age, gender: booking.gender, date: null, time: "" });
                  setBookingStep("details");
                  setPatientView("main");
                }}
              >
                <Text style={styles.confirmButtonText}>Confirm Booking</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setSelectedDoctor(null);
                  setBooking({ ...booking, date: null, time: "" });
                }}
              >
                <Text style={styles.cancelButtonText}>← Back to Doctors</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}

        {patientView === "appointments" && (
          <ScrollView>
            <Text style={styles.sectionTitle}>My Appointments</Text>
            {myAppointments.length === 0 ? (
              <Text style={styles.emptyText}>No appointments yet</Text>
            ) : (
              myAppointments
                .map((a, i) => (
                  <View key={i} style={styles.appointmentCard}>
                    <Text style={styles.appointmentDoctor}>{a.doctor}</Text>
                    <Text style={styles.appointmentStatus}>Status: {a.status}</Text>
                    {a.symptoms && <Text style={styles.appointmentDetail}>Symptoms: {a.symptoms}</Text>}
                    {a.datetime && (
                      <Text style={styles.appointmentDetail}>When: {new Date(a.datetime).toLocaleString()}</Text>
                    )}
                    
                    {(a.status === "Scheduled" || a.status === "Accepted" || a.status === "Emergency") && (
                      <TouchableOpacity
                        style={[styles.videoButton, !canVideoCallAppointment(a) && styles.videoButtonDisabled]}
                        onPress={() => {
                          if (canVideoCallAppointment(a)) {
                            startVideoCall(a.id);
                          } else {
                            const apptTime = new Date(a.datetime);
                            if (a.status === "Emergency") {
                              Alert.alert(
                                "Video Call Expired",
                                "Emergency video call window is 15 minutes from booking and has expired."
                              );
                            } else {
                              Alert.alert(
                                "Video Call Not Available",
                                `Video call will be enabled 15 minutes before your appointment time.\n\nScheduled for: ${apptTime.toLocaleString()}`
                              );
                            }
                          }
                        }}
                      >
                        <Text style={styles.videoButtonText}>
                          {canVideoCallAppointment(a) ? "📹 Start Video Call" : a.status === "Emergency" ? "📹 Call Expired" : "📹 Video Call (Not Yet Available)"}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))
            )}
          </ScrollView>
        )}

        {patientView === "prescriptions" && (
          <ScrollView>
            <Text style={styles.sectionTitle}>My Prescriptions</Text>
            {myAppointments.filter(a => a.prescription).length === 0 ? (
              <Text style={styles.emptyText}>No prescriptions yet</Text>
            ) : (
              myAppointments
                .filter(a => a.prescription)
                .map((a, i) => {
                  // Find nearby pharmacies based on patient village
                  const patientVillage = (a.patientVillage || "").toLowerCase().trim();
                  const nearbyPharmacies = pharmacies.filter(p => 
                    (p.village || "").toLowerCase() === patientVillage ||
                    (p.district || "").toLowerCase().includes(patientVillage)
                  );

                  // Parse medicines from prescription
                  const prescribedMedicines = [];
                  if (a.prescriptionItems && a.prescriptionItems.length > 0) {
                    prescribedMedicines.push(...a.prescriptionItems.map(item => item.medicine));
                  } else if (a.prescription) {
                    // Try to extract medicine names from text
                    const lines = a.prescription.split('\n');
                    lines.forEach(line => {
                      const match = line.match(/\d+\.\s*([^-]+)/);
                      if (match) prescribedMedicines.push(match[1].trim());
                    });
                  }

                  // Check availability
                  const availabilityInfo = [];
                  if (nearbyPharmacies.length > 0 && prescribedMedicines.length > 0) {
                    nearbyPharmacies.forEach(pharmacy => {
                      const availableMeds = prescribedMedicines.filter(med => 
                        pharmacy.availableMedicines.some(pm => pm.toLowerCase().includes(med.toLowerCase()))
                      );
                      if (availableMeds.length > 0) {
                        availabilityInfo.push({ pharmacy, medicines: availableMeds });
                      }
                    });
                  }

                  return (
                    <View key={i} style={styles.prescriptionCard}>
                      <Text style={styles.prescriptionDoctor}>Dr: {a.doctor}</Text>
                      <Text style={styles.prescriptionText}>{a.prescription}</Text>
                      
                      {/* Pharmacy Availability Section */}
                      {patientVillage && (
                        <View style={styles.pharmacyAvailabilitySection}>
                          <Text style={styles.pharmacyTitle}>🏪 Government Medical Availability</Text>
                          {availabilityInfo.length > 0 ? (
                            availabilityInfo.map((info, idx) => (
                              <View key={idx} style={styles.pharmacyInfoCard}>
                                <Text style={styles.pharmacyName}>✅ {info.pharmacy.name}</Text>
                                <Text style={styles.pharmacyDetail}>📍 {info.pharmacy.village}, {info.pharmacy.district}</Text>
                                <Text style={styles.pharmacyDetail}>🕒 {info.pharmacy.openTime} - {info.pharmacy.closeTime}</Text>
                                <Text style={styles.pharmacyDetail}>📅 {info.pharmacy.collectionDays}</Text>
                                <Text style={styles.availableMedicinesTitle}>Available Medicines:</Text>
                                {info.medicines.map((med, midx) => (
                                  <Text key={midx} style={styles.availableMedicine}>• {med}</Text>
                                ))}
                              </View>
                            ))
                          ) : nearbyPharmacies.length > 0 ? (
                            <View style={styles.pharmacyInfoCard}>
                              <Text style={styles.notAvailableText}>❌ Medicines not available at nearby govt medical</Text>
                              <Text style={styles.pharmacyDetail}>Please purchase from private pharmacy or consult doctor</Text>
                            </View>
                          ) : (
                            <View style={styles.pharmacyInfoCard}>
                              <Text style={styles.notAvailableText}>❌ No govt medical found near {a.patientVillage || "your village"}</Text>
                              <Text style={styles.pharmacyDetail}>Please visit nearest town for medicine collection</Text>
                            </View>
                          )}
                        </View>
                      )}

                      {/* Blood Test Section */}
                      {a.bloodTestRequired && (
                        <View style={styles.bloodTestSection}>
                          <Text style={styles.bloodTestTitle}>🩸 Blood Test Required</Text>
                          
                          {bloodTestBookings.find(b => b.appointmentId === a.id) ? (
                            <View style={styles.bloodTestBooked}>
                              {(() => {
                                const booking = bloodTestBookings.find(b => b.appointmentId === a.id);
                                return (
                                  <>
                                    <Text style={styles.bloodTestBookedTitle}>✅ Blood Test Booked</Text>
                                    {booking.type === 'home' ? (
                                      <>
                                        <Text style={styles.bloodTestDetail}>📍 Home Collection</Text>
                                        <Text style={styles.bloodTestDetail}>🕒 Slot: {booking.slot}</Text>
                                        <Text style={styles.bloodTestDetail}>👨‍⚕️ Lab Technician: {booking.technicianName}</Text>
                                        <Text style={styles.bloodTestDetail}>📞 Phone: {booking.technicianPhone}</Text>
                                        <Text style={styles.bloodTestDetail}>🏥 {booking.hospital}</Text>
                                      </>
                                    ) : (
                                      <>
                                        <Text style={styles.bloodTestDetail}>🏥 Lab Visit</Text>
                                        <Text style={styles.bloodTestDetail}>📍 {booking.labName}</Text>
                                        <Text style={styles.bloodTestDetail}>🗺️ {booking.labLocation}</Text>
                                        <Text style={styles.bloodTestDetail}>🕒 Slot: {booking.slot}</Text>
                                        <Text style={styles.bloodTestDetail}>💰 Price: ₹{booking.labPrice}</Text>
                                      </>
                                    )}
                                  </>
                                );
                              })()}
                            </View>
                          ) : (
                            <>
                              <Text style={styles.bloodTestSubtitle}>Choose date for blood test:</Text>
                              <DateTimePicker
                                value={bloodTestDate}
                                mode="date"
                                display="default"
                                onChange={(e, date) => {
                                  if (date) setBloodTestDate(date);
                                }}
                              />
                              
                              <TouchableOpacity
                                style={styles.bloodTestOption}
                                onPress={() => {
                                  // Show home slots for selected date
                                  const slots = getAvailableSlots(null, bloodTestDate, ['09:00', '10:30', '12:00', '14:00', '15:30', '17:00', '18:30']);
                                  if (slots.length === 0) {
                                    Alert.alert("No Slots", "No slots available for this date. Please choose another date.");
                                    return;
                                  }
                                  
                                  Alert.alert(
                                    "Blood Test at Home",
                                    `Date: ${bloodTestDate.toLocaleDateString()}\n\nSelect a time slot:`,
                                    [
                                      ...slots.map(slot => ({
                                        text: slot,
                                        onPress: () => {
                                          const tech = generateLabTechnician(a.patientVillage || "Your Village");
                                          const newBooking = {
                                            appointmentId: a.id,
                                            type: 'home',
                                            date: bloodTestDate.toISOString(),
                                            slot,
                                            technicianName: tech.name,
                                            technicianPhone: tech.phone,
                                            hospital: tech.hospital
                                          };
                                          setBloodTestBookings([...bloodTestBookings, newBooking]);
                                          Alert.alert(
                                            "Booking Confirmed!",
                                            `Lab Technician ${tech.name} from ${tech.hospital} will visit your home on ${bloodTestDate.toLocaleDateString()} at ${slot}.\n\nContact: ${tech.phone}`
                                          );
                                        }
                                      })),
                                      { text: "Cancel", style: "cancel" }
                                    ]
                                  );
                                }}
                              >
                                <Text style={styles.bloodTestOptionTitle}>🏠 Blood Test at Home</Text>
                                <Text style={styles.bloodTestOptionSubtitle}>Government hospital lab technician will visit</Text>
                              </TouchableOpacity>

                              <TouchableOpacity
                                style={styles.bloodTestOption}
                                onPress={() => {
                                  // Show lab options for selected date
                                  const slots = getAvailableSlots(null, bloodTestDate, ['08:00', '09:30', '11:00', '13:00', '15:00', '16:30', '18:00']);
                                  if (slots.length === 0) {
                                    Alert.alert("No Slots", "No slots available for this date. Please choose another date.");
                                    return;
                                  }
                                  
                                  const lab = generateLabDetails(a.patientVillage || "Your Village");
                                  
                                  Alert.alert(
                                    "Blood Test at Lab",
                                    `${lab.name}\n${lab.location}\nPrice: ₹${lab.price}\n\nDate: ${bloodTestDate.toLocaleDateString()}\n\nSelect a time slot:`,
                                    [
                                      ...slots.map(slot => ({
                                        text: slot,
                                        onPress: () => {
                                          const newBooking = {
                                            appointmentId: a.id,
                                            type: 'lab',
                                            date: bloodTestDate.toISOString(),
                                            slot,
                                            labName: lab.name,
                                            labLocation: lab.location,
                                            labPrice: lab.price
                                          };
                                          setBloodTestBookings([...bloodTestBookings, newBooking]);
                                          Alert.alert(
                                            "Booking Confirmed!",
                                            `Your blood test is booked at ${lab.name} on ${bloodTestDate.toLocaleDateString()} at ${slot}.\n\nLocation: ${lab.location}\nPrice: ₹${lab.price}`
                                          );
                                        }
                                      })),
                                      { text: "Cancel", style: "cancel" }
                                    ]
                                  );
                                }}
                              >
                                <Text style={styles.bloodTestOptionTitle}>🏥 Blood Test at Lab</Text>
                                <Text style={styles.bloodTestOptionSubtitle}>Visit nearby diagnostic center</Text>
                              </TouchableOpacity>
                              </>
                          )}
                        </View>
                      )}

                      <TouchableOpacity
                        style={styles.exportButton}
                        onPress={() => exportPrescription(a)}
                      >
                        <Text style={styles.exportButtonText}>📄 Export PDF</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })
            )}
          </ScrollView>
        )}

        {patientView === "past" && (
          <ScrollView>
            <Text style={styles.sectionTitle}>{t('pastAppointments')}</Text>
            {(() => {
              const now = new Date();
              const pastAppointments = myAppointments.filter(a => {
                if (a.status === "Completed") return true;
                if (a.datetime) {
                  const apptDate = new Date(a.datetime);
                  return apptDate < now && a.status !== "Cancelled";
                }
                return false;
              }).sort((a, b) => new Date(b.datetime) - new Date(a.datetime));

              if (pastAppointments.length === 0) {
                return <Text style={styles.emptyText}>No past appointments</Text>;
              }

              return pastAppointments.map((a, i) => (
                <View key={i} style={styles.appointmentCard}>
                  <View style={styles.appointmentRow}>
                    <Text style={styles.appointmentLabel}>{t('doctor')}:</Text>
                    <Text style={styles.appointmentValue}>Dr. {a.doctor}</Text>
                  </View>
                  <View style={styles.appointmentRow}>
                    <Text style={styles.appointmentLabel}>{t('date')}:</Text>
                    <Text style={styles.appointmentValue}>{new Date(a.datetime).toLocaleDateString()}</Text>
                  </View>
                  <View style={styles.appointmentRow}>
                    <Text style={styles.appointmentLabel}>{t('time')}:</Text>
                    <Text style={styles.appointmentValue}>{a.slot}</Text>
                  </View>
                  <View style={styles.appointmentRow}>
                    <Text style={styles.appointmentLabel}>Status:</Text>
                    <Text style={[styles.appointmentValue, styles.statusCompleted]}>{t('completed')}</Text>
                  </View>
                  {a.prescription && (
                    <View style={styles.prescriptionPreview}>
                      <Text style={styles.prescriptionLabel}>💊 {t('viewPrescription')}:</Text>
                      {a.doctorName && <Text style={{fontSize: 12, color: '#666'}}>By: Dr. {a.doctorName}</Text>}
                      {(a.prescriptionDate || a.prescriptionTime) && <Text style={{fontSize: 12, color: '#666'}}>{a.prescriptionDate} {a.prescriptionTime ? `at ${a.prescriptionTime}` : ''}</Text>}
                      <Text style={styles.prescriptionText} numberOfLines={3}>{a.prescription}</Text>
                    </View>
                  )}
                  {a.prescription && (
                    <TouchableOpacity
                      style={styles.downloadPrescriptionButton}
                      onPress={() => exportPrescription(a)}
                    >
                      <Text style={styles.downloadButtonText}>📥 {t('downloadPrescription')}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ));
            })()}
          </ScrollView>
        )}

        {patientView === "ambulance" && (
          <ScrollView>
            <Text style={styles.sectionTitle}>{t('bookAmbulance') || '🚑 Book Ambulance'}</Text>
            <View style={styles.bookingForm}>
              <Text style={styles.label}>{t('pickupAddress') || 'Pickup Address'}</Text>
              <TextInput
                style={[styles.input, { height: 80 }]}
                placeholder={t('enterFullAddress') || "Enter full address with landmarks"}
                multiline
                value={booking.ambulanceAddress || ''}
                onChangeText={t => setBooking({ ...booking, ambulanceAddress: t })}
              />

              <Text style={styles.label}>{t('hospitalName') || 'Hospital Name'}</Text>
              <TextInput
                style={styles.input}
                placeholder={t('enterHospitalName') || "Enter destination hospital name"}
                value={booking.ambulanceHospital || ''}
                onChangeText={t => setBooking({ ...booking, ambulanceHospital: t })}
              />

              <Text style={styles.label}>{t('contactNumber') || 'Contact Number'}</Text>
              <TextInput
                style={styles.input}
                placeholder={t('enterPhoneNumber') || "Enter phone number"}
                keyboardType="phone-pad"
                value={booking.ambulancePhone || patientReg?.phone || ''}
                onChangeText={t => setBooking({ ...booking, ambulancePhone: t })}
              />

              <TouchableOpacity
                style={styles.confirmButton}
                onPress={() => {
                  if (!booking.ambulanceAddress || !booking.ambulanceHospital) {
                    Alert.alert(t('error') || "Error", t('fillAllFields') || "Please fill all fields");
                    return;
                  }
                  if (!booking.ambulancePhone || !isValidPhone(booking.ambulancePhone)) {
                    Alert.alert(t('error') || "Error", t('validPhoneRequired') || "Please enter a valid 10-digit phone number");
                    return;
                  }
                  
                  Alert.alert(
                    t('ambulanceBooked') || "🚑 Ambulance Booked!",
                    t('ambulanceConfirmation') || `Ambulance will arrive at your location in 5 minutes.\n\nPickup: ${booking.ambulanceAddress}\nDestination: ${booking.ambulanceHospital}\nContact: ${booking.ambulancePhone}`,
                    [
                      {
                        text: t('ok') || 'OK',
                        onPress: () => {
                          setBooking({ ...booking, ambulanceAddress: '', ambulanceHospital: '', ambulancePhone: '' });
                          setPatientView("main");
                        }
                      }
                    ]
                  );
                }}
              >
                <Text style={styles.confirmButtonText}>{t('confirmAmbulanceBooking') || '🚑 Confirm Ambulance Booking'}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.confirmButton, { backgroundColor: '#718096', marginTop: 10 }]}
                onPress={() => {
                  setBooking({ ...booking, ambulanceAddress: '', ambulanceHospital: '', ambulancePhone: '' });
                  setPatientView("main");
                }}
              >
                <Text style={styles.confirmButtonText}>{t('cancel') || 'Cancel'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    );
  }

  /* ---------------- DOCTOR ---------------- */

  if (screen === "doctor") {
    const myAppointments = appointments.filter(a => a.doctor === currentDoctor.name);

    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>👨‍⚕️ Dr. {currentDoctor?.name}</Text>
          <View style={styles.headerButtons}>
            <View style={styles.languagePicker}>
              <TouchableOpacity onPress={() => setLang('en')} style={[styles.langBtn, lang === 'en' && styles.langBtnActive]}>
                <Text style={lang === 'en' ? styles.langBtnTextActive : styles.langBtnText}>EN</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setLang('hi')} style={[styles.langBtn, lang === 'hi' && styles.langBtnActive]}>
                <Text style={lang === 'hi' ? styles.langBtnTextActive : styles.langBtnText}>HI</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setLang('kn')} style={[styles.langBtn, lang === 'kn' && styles.langBtnActive]}>
                <Text style={lang === 'kn' ? styles.langBtnTextActive : styles.langBtnText}>KN</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.homeButton} onPress={goHome}>
              <Text style={styles.homeButtonText}>🏠 Home</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
              <Text style={styles.logoutBtnText}>{t('logout')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView>
          <Text style={styles.sectionTitle}>Patient Appointments ({myAppointments.length})</Text>
          
          {myAppointments.length === 0 ? (
            <Text style={styles.emptyText}>No appointments booked yet</Text>
          ) : (
            myAppointments.map((a, i) => (
              <View key={i} style={styles.doctorAppointmentCard}>
                <View style={styles.patientInfo}>
                  <Text style={styles.patientName}>👤 {a.patient}</Text>
                  <Text style={styles.appointmentDetail}>Age: {a.age} | Gender: {a.gender}</Text>
                  {a.symptoms ? <Text style={styles.appointmentDetail}>Symptoms: {a.symptoms}</Text> : null}
                  {a.patientPhone ? <Text style={styles.appointmentDetail}>Phone: {a.patientPhone}</Text> : null}
                  {a.doctorFee !== undefined ? <Text style={styles.appointmentDetail}>Fee: {a.doctorFee ? `₹${a.doctorFee}` : 'Free'}</Text> : null}
                  <Text style={[styles.statusBadge, a.status === "Treatment Done" && styles.statusDone]}>
                    Status: {a.status}
                  </Text>
                </View>

                {/* Video Call Button */}
                {(a.status === "Scheduled" || a.status === "Accepted" || a.status === "Emergency") && (() => {
                  const now = new Date();
                  const apptTime = new Date(a.datetime);
                  let canAccept;
                  if (a.status === "Emergency") {
                    const expiresAt = new Date(apptTime.getTime() + 15 * 60 * 1000);
                    canAccept = now <= expiresAt; // doctor can accept immediately within 15 min
                  } else {
                    const fifteenMinBefore = new Date(apptTime.getTime() - 15 * 60 * 1000);
                    canAccept = now >= fifteenMinBefore;
                  }
                  
                  return (
                    <TouchableOpacity
                      style={[styles.acceptButton, !canAccept && styles.acceptButtonDisabled]}
                      onPress={() => {
                        if (!canAccept) {
                          if (a.status === "Emergency") {
                            Alert.alert(
                              "Call Window Expired",
                              "Emergency video call window is 15 minutes from booking and has expired."
                            );
                          } else {
                            const fifteenMinBefore = new Date(apptTime.getTime() - 15 * 60 * 1000);
                            Alert.alert(
                              "Too Early",
                              `Video call can only be accepted 15 minutes before appointment time.\n\nAppointment: ${apptTime.toLocaleString()}\nAvailable from: ${fifteenMinBefore.toLocaleString()}`
                            );
                          }
                          return;
                        }
                        const copy = [...appointments];
                        const index = appointments.findIndex((apt) => apt.id === a.id);
                        if (index === -1) {
                          Alert.alert("Error", "Appointment not found while accepting call.");
                        } else {
                          copy[index].status = "Accepted";
                          copy[index].doctorJoinedAt = new Date().toISOString();
                          setAppointments(copy);
                        }
                        startVideoCall(a.id);
                      }}
                      disabled={!canAccept}
                    >
                      <Text style={styles.acceptButtonText}>
                        {canAccept ? "📹 Accept & Start Call" : "📹 Call Available in 15 min"}
                      </Text>
                    </TouchableOpacity>
                  );
                })()}

                {/* Prescription Section */}
                <View style={styles.prescriptionSection}>
                  <Text style={styles.label}>Write Prescription</Text>
                  
                  {/* Show existing prescriptionItems if we're editing this appointment */}
                  {currentAppointmentIndex === i && prescriptionItems.length > 0 && prescriptionItems.map((item, idx) => (
                    <View key={idx} style={styles.prescriptionItemCard}>
                      <Text style={styles.label}>Medicine {idx + 1}</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="Medicine name"
                        value={item.medicine}
                        onChangeText={t => {
                          const updated = [...prescriptionItems];
                          updated[idx].medicine = t;
                          setPrescriptionItems(updated);
                        }}
                      />
                      
                      {/* Medicine Suggestions */}
                      {item.medicine.length >= 2 && (
                        <View style={styles.suggestionsContainer}>
                          {getMedicines().filter(m =>
                            m.toLowerCase().includes(item.medicine.toLowerCase())
                          ).slice(0, 5).map(m => (
                            <TouchableOpacity
                              key={m}
                              style={styles.suggestionItem}
                              onPress={() => {
                                const updated = [...prescriptionItems];
                                updated[idx].medicine = m;
                                setPrescriptionItems(updated);
                              }}
                            >
                              <Text style={styles.suggestionText}>💊 {m}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}

                      <Text style={styles.label}>Number of Days</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="e.g., 3, 5, 7"
                        keyboardType="numeric"
                        value={item.days}
                        onChangeText={t => {
                          const updated = [...prescriptionItems];
                          updated[idx].days = t;
                          setPrescriptionItems(updated);
                        }}
                      />

                      <Text style={styles.label}>Timing</Text>
                      <View style={styles.timingCheckboxContainer}>
                        <TouchableOpacity
                          style={styles.checkboxRow}
                          onPress={() => {
                            const updated = [...prescriptionItems];
                            updated[idx].morning = !updated[idx].morning;
                            setPrescriptionItems(updated);
                          }}
                        >
                          <View style={[styles.checkbox, item.morning && styles.checkboxChecked]}>
                            {item.morning && <Text style={styles.checkboxText}>✓</Text>}
                          </View>
                          <Text style={styles.checkboxLabel}>🌅 Morning</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.checkboxRow}
                          onPress={() => {
                            const updated = [...prescriptionItems];
                            updated[idx].afternoon = !updated[idx].afternoon;
                            setPrescriptionItems(updated);
                          }}
                        >
                          <View style={[styles.checkbox, item.afternoon && styles.checkboxChecked]}>
                            {item.afternoon && <Text style={styles.checkboxText}>✓</Text>}
                          </View>
                          <Text style={styles.checkboxLabel}>☀️ Afternoon</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.checkboxRow}
                          onPress={() => {
                            const updated = [...prescriptionItems];
                            updated[idx].night = !updated[idx].night;
                            setPrescriptionItems(updated);
                          }}
                        >
                          <View style={[styles.checkbox, item.night && styles.checkboxChecked]}>
                            {item.night && <Text style={styles.checkboxText}>✓</Text>}
                          </View>
                          <Text style={styles.checkboxLabel}>🌙 Night</Text>
                        </TouchableOpacity>
                      </View>

                      {idx > 0 && (
                        <TouchableOpacity
                          style={styles.removeMedicineButton}
                          onPress={() => {
                            const updated = prescriptionItems.filter((_, i) => i !== idx);
                            setPrescriptionItems(updated);
                          }}
                        >
                          <Text style={styles.removeMedicineButtonText}>✖️ Remove Medicine</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}

                  {currentAppointmentIndex === i && (
                    <TouchableOpacity
                      style={styles.addMedicineButton}
                      onPress={() => {
                        setPrescriptionItems([...prescriptionItems, { medicine: "", days: "3", morning: false, afternoon: false, night: false }]);
                      }}
                    >
                      <Text style={styles.addMedicineButtonText}>➕ Add Another Medicine</Text>
                    </TouchableOpacity>
                  )}

                  {currentAppointmentIndex === i && (
                    <View style={styles.bloodTestContainer}>
                      <TouchableOpacity
                        style={styles.checkboxRow}
                        onPress={() => setBloodTestRequired(!bloodTestRequired)}
                      >
                        <View style={[styles.checkbox, bloodTestRequired && styles.checkboxChecked]}>
                          {bloodTestRequired && <Text style={styles.checkboxText}>✓</Text>}
                        </View>
                        <Text style={[styles.checkboxLabel, { fontWeight: '600' }]}>🩸 Blood Test Required</Text>
                      </TouchableOpacity>
                      {bloodTestRequired && (
                        <View style={{ marginTop: 8 }}>
                          <Text style={[styles.label, { marginTop: 6 }]}>Select Blood Test Types</Text>
                          <View style={styles.timingCheckboxContainer}>
                            {BLOOD_TEST_TYPES.map(test => {
                              const checked = selectedBloodTests.includes(test);
                              return (
                                <TouchableOpacity
                                  key={test}
                                  style={styles.checkboxRow}
                                  onPress={() => {
                                    setSelectedBloodTests(prev => (
                                      checked ? prev.filter(t => t !== test) : [...prev, test]
                                    ));
                                  }}
                                >
                                  <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                                    {checked && <Text style={styles.checkboxText}>✓</Text>}
                                  </View>
                                  <Text style={styles.checkboxLabel}>{test}</Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      )}
                    </View>
                  )}

                  {currentAppointmentIndex === i && (
                    <View style={{ marginBottom: 12 }}>
                      <Text style={styles.label}>Optional Imaging/Scanning Notes</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="e.g., MRI brain, CT chest, Ultrasound abdomen"
                        value={imagingNotes}
                        onChangeText={setImagingNotes}
                        multiline
                      />
                    </View>
                  )}

                  <TouchableOpacity
                    style={styles.savePrescriptionButton}
                    onPress={() => {
                      if (currentAppointmentIndex !== i) {
                        // Start editing
                        setCurrentAppointmentIndex(i);
                        if (a.prescriptionItems && a.prescriptionItems.length > 0) {
                          setPrescriptionItems(a.prescriptionItems);
                        } else {
                          setPrescriptionItems([{ medicine: "", days: "3", morning: false, afternoon: false, night: false }]);
                        }
                        setBloodTestRequired(!!a.bloodTestRequired);
                        setSelectedBloodTests(Array.isArray(a.bloodTestTypes) ? a.bloodTestTypes : []);
                        setImagingNotes(a.imagingNotes || "");
                        return;
                      }

                      // Validate
                      const hasValidMedicine = prescriptionItems.some(item => item.medicine.trim() !== "");
                      if (!hasValidMedicine) {
                        Alert.alert("Error", "Please add at least one medicine");
                        return;
                      }

                      // Generate prescription text
                      const prescText = prescriptionItems
                        .filter(item => item.medicine.trim() !== "")
                        .map((item, idx) => {
                          const timing = [];
                          if (item.morning) timing.push("Morning");
                          if (item.afternoon) timing.push("Afternoon");
                          if (item.night) timing.push("Night");
                          const timingText = timing.length > 0 ? timing.join(", ") : "As needed";
                          return `${idx + 1}. ${item.medicine} - ${item.days} days (${timingText})`;
                        })
                        .join("\n");

                      const copy = [...appointments];
                      const index = appointments.findIndex((apt) => apt.id === a.id);
                      const now = new Date();
                      if (index === -1) {
                        Alert.alert("Error", "Appointment not found while saving prescription.");
                      } else {
                        copy[index].prescription = prescText;
                        copy[index].prescriptionItems = prescriptionItems.filter(item => item.medicine.trim() !== "");
                        copy[index].bloodTestRequired = bloodTestRequired;
                        copy[index].bloodTestTypes = bloodTestRequired ? selectedBloodTests : [];
                        copy[index].imagingNotes = imagingNotes;
                        copy[index].status = "Completed";
                        copy[index].doctorName = currentDoctor.name;
                        copy[index].prescriptionDate = now.toLocaleDateString();
                        copy[index].prescriptionTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                        setAppointments(copy);
                      }
                      setPrescriptionItems([{ medicine: "", days: "3", morning: false, afternoon: false, night: false }]);
                      setBloodTestRequired(false);
                      setSelectedBloodTests([]);
                      setImagingNotes("");
                      setCurrentAppointmentIndex(null);
                      Alert.alert("Success", "Prescription saved!");
                    }}
                  >
                    <Text style={styles.savePrescriptionButtonText}>
                      {currentAppointmentIndex === i ? "💾 Save Prescription" : "✏️ Edit Prescription"}
                    </Text>
                  </TouchableOpacity>

                  {a.prescription && (
                    <View style={{marginTop: 10, padding: 10, backgroundColor: '#e6fffa', borderRadius: 6}}>
                      <Text style={{fontWeight: 'bold', marginBottom: 5}}>Current Prescription:</Text>
                      {a.doctorName && <Text style={{fontSize: 12, color: '#666'}}>By: Dr. {a.doctorName}</Text>}
                      {(a.prescriptionDate || a.prescriptionTime) && <Text style={{fontSize: 12, color: '#666'}}>{a.prescriptionDate} {a.prescriptionTime ? `at ${a.prescriptionTime}` : ''}</Text>}
                      <Text>{a.prescription}</Text>
                      {a.imagingNotes ? (
                        <View style={{marginTop: 8}}>
                          <Text style={{fontWeight: '600'}}>🧲 Imaging / Scanning Notes:</Text>
                          <Text style={{color: '#2d3748'}}>{a.imagingNotes}</Text>
                        </View>
                      ) : null}
                      {a.bloodTestRequired && Array.isArray(a.bloodTestTypes) && a.bloodTestTypes.length > 0 && (
                        <View style={{marginTop: 8}}>
                          <Text style={{fontWeight: '600'}}>🩸 Tests Prescribed:</Text>
                          {a.bloodTestTypes.map((bt, idx) => (
                            <Text key={idx} style={{color: '#2d3748'}}>• {bt}</Text>
                          ))}
                        </View>
                      )}
                    </View>
                  )}
                </View>

                {/* Status Management */}
                <View style={styles.statusButtons}>
                  <TouchableOpacity
                    style={[styles.statusButton, styles.cancelledButton]}
                    onPress={() => {
                      const copy = [...appointments];
                      const index = appointments.findIndex((apt) => apt.id === a.id);
                      if (index === -1) {
                        Alert.alert("Error", "Appointment not found while cancelling.");
                      } else {
                        copy[index].status = "Cancelled";
                        setAppointments(copy);
                      }
                    }}
                  >
                    <Text style={styles.statusButtonText}>❌ Cancelled</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.statusButton, styles.doneButton]}
                    onPress={() => {
                      const copy = [...appointments];
                      const index = appointments.findIndex((apt) => apt.id === a.id);
                      if (index === -1) {
                        Alert.alert("Error", "Appointment not found while marking done.");
                      } else {
                        copy[index].status = "Treatment Done";
                        setAppointments(copy);
                      }
                    }}
                  >
                    <Text style={styles.statusButtonText}>✅ Done</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.statusButton, styles.rescheduledButton]}
                    onPress={() => {
                      const copy = [...appointments];
                      const index = appointments.findIndex((apt) => apt.id === a.id);
                      if (index === -1) {
                        Alert.alert("Error", "Appointment not found while rescheduling.");
                      } else {
                        copy[index].status = "Rescheduled";
                        setAppointments(copy);
                      }
                    }}
                  >
                    <Text style={styles.statusButtonText}>🔄 Reschedule</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }


  const validateForm = () => {
    const newErrors = {};
    if (!doctorForm.name.trim()) newErrors.name = 'Name is required';
    if (!doctorForm.pin.trim() || !/^\d{4}$/.test(doctorForm.pin)) 
      newErrors.pin = 'PIN must be 4 digits';
    const chosenSpec = (doctorForm.customSpec || doctorForm.specialization || '').trim();
    if (!chosenSpec)
      newErrors.specialization = 'Specialization is required';
    if (!doctorForm.gender) newErrors.gender = 'Gender is required';
    const parsedSlots = parseAvailability(doctorForm.availabilityText);
    if (parsedSlots.length === 0) newErrors.availabilityText = 'Add at least one slot (e.g., 10:00, 12:30)';
    const feeNumber = Number(doctorForm.fee || 0);
    if (Number.isNaN(feeNumber) || feeNumber < 0) newErrors.fee = 'Fee must be 0 or a positive number';
    const ratingNum = Number(doctorForm.rating || 0);
    if (Number.isNaN(ratingNum) || ratingNum < 0 || ratingNum > 5) newErrors.rating = 'Rating must be between 0 and 5';
    const expNum = Number(doctorForm.experienceYears || 0);
    if (Number.isNaN(expNum) || expNum < 0) newErrors.experienceYears = 'Experience must be 0 or more';
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSaveDoctor = () => {
    // Check if this is an emergency doctor save
    if (isEditingEmergency) {
      if (!emergencyDoctorForm.name || !emergencyDoctorForm.specialization || !emergencyDoctorForm.pin) {
        Alert.alert("Error", "Please fill all emergency doctor fields");
        return;
      }
      if (emergencyDoctorForm.pin.length !== 4) {
        Alert.alert("Error", "PIN must be 4 digits");
        return;
      }
      
      const savedName = emergencyDoctorForm.name;
      setEmergencyDoctor({
        name: savedName,
        specialization: emergencyDoctorForm.specialization,
        pin: emergencyDoctorForm.pin
      });
      
      setEmergencyDoctorForm({});
      setIsEditingEmergency(false);
      setIsModalVisible(false);
      Alert.alert("Success", `Emergency Doctor ${savedName} assigned on duty!`);
      return;
    }
    
    // Regular doctor save
    if (!validateForm()) return;
    const availability = parseAvailability(doctorForm.availabilityText);
    const feeNumber = Number(doctorForm.fee || 0);
    const ratingNum = Number(doctorForm.rating || 0);
    const expNum = Number(doctorForm.experienceYears || 0);
    const chosenSpec = (doctorForm.customSpec || doctorForm.specialization || '').trim();
    
    if (editingDoctor) {
      // Update existing doctor
      setDoctors(doctors.map(d => 
        d.id === editingDoctor.id ? { ...doctorForm, specialization: chosenSpec, id: editingDoctor.id, availability, fee: feeNumber, rating: ratingNum, experienceYears: expNum } : d
      ));
    } else {
      // Add new doctor
      setDoctors([...doctors, { ...doctorForm, specialization: chosenSpec, id: Date.now(), availability, fee: feeNumber, rating: ratingNum, experienceYears: expNum }]);
    }
    
    setDoctorForm({});
    setEditingDoctor(null);
    setIsModalVisible(false);
  };

  const handleEditDoctor = (doctor) => {
    setEditingDoctor(doctor);
    setDoctorForm({
      name: doctor.name,
      pin: doctor.pin,
      specialization: doctor.specialization,
      customSpec: doctor.specialization || '',
      gender: doctor.gender || 'Male',
      availabilityText: (doctor.availability || []).join(', '),
      fee: String(doctor.fee ?? 0),
      rating: String(doctor.rating ?? 0),
      experienceYears: String(doctor.experienceYears ?? 0)
    });
    setIsModalVisible(true);
  };

  if (screen === "admin") {
    const totalPatients = patientReg ? 1 : 0;
    const totalAppointments = appointments.length;

    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.adminTitle}>👨‍⚕️ Admin Dashboard</Text>
          <View style={styles.headerButtons}>
            <View style={styles.languagePicker}>
              <TouchableOpacity onPress={() => setLang('en')} style={[styles.langBtn, lang === 'en' && styles.langBtnActive]}>
                <Text style={lang === 'en' ? styles.langBtnTextActive : styles.langBtnText}>EN</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setLang('hi')} style={[styles.langBtn, lang === 'hi' && styles.langBtnActive]}>
                <Text style={lang === 'hi' ? styles.langBtnTextActive : styles.langBtnText}>HI</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setLang('kn')} style={[styles.langBtn, lang === 'kn' && styles.langBtnActive]}>
                <Text style={lang === 'kn' ? styles.langBtnTextActive : styles.langBtnText}>KN</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.homeButton} onPress={goHome}>
              <Text style={styles.homeButtonText}>🏠 Home</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
              <Text style={styles.logoutBtnText}>{t('logout')}</Text>
            </TouchableOpacity>
          </View>
        </View>
        
        <ScrollView>
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{doctors.length}</Text>
              <Text style={styles.statLabel}>👨‍⚕️ Doctors</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{totalPatients}</Text>
              <Text style={styles.statLabel}>👤 Patients</Text>
            </View>
          </View>

          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{totalAppointments}</Text>
              <Text style={styles.statLabel}>📅 Appointments</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>
                {appointments.filter(a => a.status === "Treatment Done").length}
              </Text>
              <Text style={styles.statLabel}>✅ Completed</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Doctor Management</Text>
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => {
                setDoctorForm({ gender: 'Male', availabilityText: '10:00, 11:30, 14:00', fee: '0', rating: '4.5', experienceYears: '5' });
                setEditingDoctor(null);
                setErrors({});
                setIsModalVisible(true);
              }}
            >
              <Text style={styles.addButtonText}>+ Add New Doctor</Text>
            </TouchableOpacity>

            <View style={styles.doctorsList}>
              {doctors.map(doctor => (
                <View key={doctor.id} style={styles.doctorCard}>
                  <View style={styles.doctorInfo}>
                    <Text style={styles.doctorName}>{doctor.name}</Text>
                    <Text style={styles.doctorSpecialty}>{doctor.specialization}</Text>
                    {doctor.rating !== undefined && (
                      <Text style={styles.doctorSpecialty}>Rating: {doctor.rating}★</Text>
                    )}
                    {doctor.experienceYears !== undefined && (
                      <Text style={styles.doctorSpecialty}>Experience: {doctor.experienceYears} yrs</Text>
                    )}
                    <Text style={styles.doctorSpecialty}>Gender: {doctor.gender || 'N/A'}</Text>
                    <Text style={styles.doctorSpecialty}>Fee: {doctor.fee ? `₹${doctor.fee}` : 'Free'}</Text>
                    <Text style={styles.doctorSpecialty}>Slots: {(doctor.availability || []).join(', ') || 'Not set'}</Text>
                    <Text style={styles.doctorPin}>PIN: {doctor.pin}</Text>
                    <View style={styles.emergencyDutyRow}>
                      <Text style={styles.emergencyDutyLabel}>🚨 Emergency Duty:</Text>
                      <TouchableOpacity
                        style={[styles.emergencyDutyToggle, doctor.onEmergencyDuty && styles.emergencyDutyActive]}
                        onPress={() => {
                          const updated = doctors.map(d => 
                            d.id === doctor.id ? { ...d, onEmergencyDuty: !d.onEmergencyDuty } : d
                          );
                          setDoctors(updated);
                        }}
                      >
                        <Text style={styles.emergencyDutyToggleText}>
                          {doctor.onEmergencyDuty ? 'ON' : 'OFF'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  <View style={styles.doctorActions}>
                    <TouchableOpacity 
                      style={styles.editButton}
                      onPress={() => handleEditDoctor(doctor)}
                    >
                      <Text style={styles.buttonText}>✏️ Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={styles.deleteButton}
                      onPress={() => {
                        Alert.alert(
                          "Delete Doctor",
                          `Are you sure you want to delete ${doctor.name}?`,
                          [
                            { text: "Cancel", style: "cancel" },
                            { 
                              text: "Delete", 
                              style: "destructive",
                              onPress: () => setDoctors(doctors.filter(d => d.id !== doctor.id))
                            }
                          ]
                        );
                      }}
                    >
                      <Text style={styles.buttonText}>🗑️ Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* Pharmacy Management Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Pharmacy Management</Text>
            <TouchableOpacity
              style={[styles.addButton, {backgroundColor: '#38b2ac'}]}
              onPress={() => {
                Alert.alert(
                  "Add Pharmacy",
                  "Feature to add new government medical stores. Currently showing default PM Shri centers.",
                  [{text: "OK"}]
                );
              }}
            >
              <Text style={styles.addButtonText}>+ Add Government Medical Store</Text>
            </TouchableOpacity>

            <View style={styles.doctorsList}>
              {pharmacies.map(pharmacy => (
                <View key={pharmacy.id} style={[styles.doctorCard, {borderLeftWidth: 4, borderLeftColor: '#38b2ac'}]}>
                  <View style={styles.doctorInfo}>
                    <Text style={styles.doctorName}>🏪 {pharmacy.name}</Text>
                    <Text style={styles.doctorSpecialty}>📍 {pharmacy.village}, {pharmacy.district}</Text>
                    <Text style={styles.doctorSpecialty}>🕒 {pharmacy.openTime} - {pharmacy.closeTime}</Text>
                    <Text style={styles.doctorSpecialty}>📅 {pharmacy.collectionDays}</Text>
                    <Text style={[styles.doctorSpecialty, {fontWeight: 'bold', marginTop: 5}]}>Available Medicines:</Text>
                    <Text style={styles.doctorPin}>{pharmacy.availableMedicines.slice(0, 5).join(', ')}...</Text>
                  </View>
                  <View style={styles.doctorActions}>
                    <TouchableOpacity 
                      style={[styles.editButton, {backgroundColor: '#38b2ac'}]}
                      onPress={() => {
                        Alert.alert(
                          "Edit Pharmacy",
                          `Edit ${pharmacy.name}. Feature coming soon.`,
                          [{text: "OK"}]
                        );
                      }}
                    >
                      <Text style={styles.buttonText}>✏️ Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={styles.deleteButton}
                      onPress={() => {
                        Alert.alert(
                          "Delete Pharmacy",
                          `Are you sure you want to delete ${pharmacy.name}?`,
                          [
                            { text: "Cancel", style: "cancel" },
                            { 
                              text: "Delete", 
                              style: "destructive",
                              onPress: () => setPharmacies(pharmacies.filter(p => p.id !== pharmacy.id))
                            }
                          ]
                        );
                      }}
                    >
                      <Text style={styles.buttonText}>🗑️ Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* Emergency Doctor Management Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🚨 Emergency Doctor On Duty</Text>
            
            {emergencyDoctor ? (
              <View style={[styles.doctorCard, {borderLeftWidth: 4, borderLeftColor: '#f56565'}]}>
                <View style={styles.doctorInfo}>
                  <Text style={[styles.doctorName, {color: '#f56565'}]}>🚨 {emergencyDoctor.name}</Text>
                  <Text style={styles.doctorSpecialty}>📚 Specialization: {emergencyDoctor.specialization}</Text>
                  <Text style={styles.doctorPin}>PIN: {emergencyDoctor.pin}</Text>
                  <Text style={[styles.doctorSpecialty, {marginTop: 8, color: '#22543d', fontWeight: '600'}]}>✅ Currently On Duty</Text>
                </View>
                <View style={styles.doctorActions}>
                  <TouchableOpacity 
                    style={[styles.editButton, {backgroundColor: '#f6ad55'}]}
                    onPress={() => {
                      setEmergencyDoctorForm(emergencyDoctor);
                      setIsEditingEmergency(true);
                      setIsModalVisible(true);
                    }}
                  >
                    <Text style={styles.buttonText}>✏️ Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={styles.deleteButton}
                    onPress={() => {
                      Alert.alert(
                        "Remove Emergency Doctor",
                        `Remove ${emergencyDoctor.name} from emergency duty?`,
                        [
                          { text: "Cancel", style: "cancel" },
                          { 
                            text: "Remove", 
                            style: "destructive",
                            onPress: () => setEmergencyDoctor(null)
                          }
                        ]
                      );
                    }}
                  >
                    <Text style={styles.buttonText}>🗑️ Remove</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.addButton, {backgroundColor: '#f56565'}]}
                onPress={() => {
                  setEmergencyDoctorForm({ specialization: 'MBBS' });
                  setIsEditingEmergency(true);
                  setIsModalVisible(true);
                }}
              >
                <Text style={styles.addButtonText}>+ Assign Emergency Doctor On Duty</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>

        {/* Add/Edit Doctor Modal */}
        <Modal
          animationType="slide"
          transparent={true}
          visible={isModalVisible}

          onRequestClose={() => setIsModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <ScrollView contentContainerStyle={styles.modalScrollContent}>
                {isEditingEmergency ? (
                  <>
                    <Text style={styles.modalTitle}>
                      🚨 {emergencyDoctor ? 'Edit Emergency Doctor' : 'Assign Emergency Doctor On Duty'}
                    </Text>
                    
                    <Text style={styles.label}>Doctor Name</Text>
                    <TextInput
                      style={[styles.input, errors.name && styles.inputError]}
                      placeholder="Enter emergency doctor's full name"
                      value={emergencyDoctorForm.name || ''}
                      onChangeText={text => setEmergencyDoctorForm({...emergencyDoctorForm, name: text})}
                    />

                    <Text style={styles.label}>Specialization</Text>
                    <View style={styles.pickerContainer}>
                      <Picker
                        selectedValue={emergencyDoctorForm.specialization}
                        onValueChange={(itemValue) => setEmergencyDoctorForm({...emergencyDoctorForm, specialization: itemValue})}
                      >
                        <Picker.Item label="MBBS (General)" value="MBBS" />
                        <Picker.Item label="MD (Internal Medicine)" value="MD" />
                        <Picker.Item label="BDS (Dental)" value="BDS" />
                      </Picker>
                    </View>

                    <Text style={styles.label}>4-digit PIN</Text>
                    <TextInput
                      style={[styles.input, errors.pin && styles.inputError]}
                      placeholder="Enter 4-digit PIN"
                      keyboardType="numeric"
                      maxLength={4}
                      value={emergencyDoctorForm.pin || ''}
                      secureTextEntry
                      onChangeText={text => setEmergencyDoctorForm({...emergencyDoctorForm, pin: text})}
                    />
                  </>
                ) : (
                  <>
                    <Text style={styles.modalTitle}>
                      {editingDoctor ? 'Edit Doctor' : 'Add New Doctor'}
                    </Text>
                
                <Text style={styles.label}>Full Name</Text>
                <TextInput
                  style={[styles.input, errors.name && styles.inputError]}
                  placeholder="Enter doctor's full name"
                  value={doctorForm.name || ''}
                  onChangeText={text => setDoctorForm({...doctorForm, name: text})}
                />
                {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}

                <Text style={styles.label}>4-digit PIN</Text>
                <TextInput
                  style={[styles.input, errors.pin && styles.inputError]}
                  placeholder="Enter 4-digit PIN"
                  keyboardType="numeric"
                  maxLength={4}
                  value={doctorForm.pin || ''}
                  secureTextEntry
                  onChangeText={text => setDoctorForm({...doctorForm, pin: text})}
                />
                {errors.pin && <Text style={styles.errorText}>{errors.pin}</Text>}

                  <Text style={styles.label}>Specialization</Text>
                  <TextInput
                    style={[styles.input, errors.specialization && styles.inputError]}
                    placeholder="e.g., Diabetologist"
                    value={doctorForm.customSpec || ''}
                    onChangeText={text => setDoctorForm({ ...doctorForm, customSpec: text })}
                  />
                  {errors.specialization && <Text style={styles.errorText}>{errors.specialization}</Text>}

              <Text style={styles.label}>Gender</Text>
              <View style={styles.genderContainer}>
                {['Male', 'Female', 'Other'].map(g => (
                  <TouchableOpacity
                    key={g}
                    style={[styles.genderButton, doctorForm.gender === g && styles.genderSelected]}
                    onPress={() => setDoctorForm({ ...doctorForm, gender: g })}
                  >
                    <Text style={doctorForm.gender === g ? styles.genderTextSelected : styles.genderText}>{g}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {errors.gender && <Text style={styles.errorText}>{errors.gender}</Text>}

              <Text style={styles.label}>Time Slots (comma separated)</Text>
              <TextInput
                style={[styles.input, errors.availabilityText && styles.inputError]}
                placeholder="e.g., 09:00, 10:30, 15:00"
                value={doctorForm.availabilityText || '10:00, 11:30, 14:00'}
                onChangeText={text => setDoctorForm({ ...doctorForm, availabilityText: text })}
              />
              {errors.availabilityText && <Text style={styles.errorText}>{errors.availabilityText}</Text>}

              <View style={styles.slotAddRow}>
                <TouchableOpacity
                  style={styles.addSlotButton}
                  onPress={() => setSlotPickerVisible(true)}
                >
                  <Text style={styles.addSlotButtonText}>⏰ Pick time</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.addSlotButtonSecondary}
                  onPress={() => {
                    if (!slotPickerTime) {
                      Alert.alert("Error", "Please pick a time first");
                      return;
                    }
                    const formatted = formatTime(slotPickerTime);
                    const existing = parseAvailability(doctorForm.availabilityText || '10:00, 11:30, 14:00');
                    if (!existing.includes(formatted)) {
                      const updated = [...existing, formatted].join(', ');
                      setDoctorForm({ ...doctorForm, availabilityText: updated });
                    }
                  }}
                >
                  <Text style={styles.addSlotButtonText}>➕ Add slot</Text>
                </TouchableOpacity>
              </View>

              {slotPickerVisible && (
                <DateTimePicker
                  value={slotPickerTime || new Date()}
                  mode="time"
                  display="default"
                  onChange={(e, selected) => {
                    if (selected) setSlotPickerTime(selected);
                    setSlotPickerVisible(false);
                  }}
                />
              )}

              <Text style={styles.label}>Consultation Fee (₹) — 0 means free</Text>
              <TextInput
                style={[styles.input, errors.fee && styles.inputError]}
                placeholder="Enter fee"
                keyboardType="numeric"
                value={doctorForm.fee || '0'}
                onChangeText={text => setDoctorForm({ ...doctorForm, fee: text })}
              />
              {errors.fee && <Text style={styles.errorText}>{errors.fee}</Text>}

                <Text style={styles.label}>Rating (0-5)</Text>
                <TextInput
                  style={[styles.input, errors.rating && styles.inputError]}
                  placeholder="e.g., 4.5"
                  keyboardType="decimal-pad"
                  value={doctorForm.rating || '4.5'}
                  onChangeText={text => setDoctorForm({ ...doctorForm, rating: text })}
                />
                {errors.rating && <Text style={styles.errorText}>{errors.rating}</Text>}

                <Text style={styles.label}>Experience (years)</Text>
                <TextInput
                  style={[styles.input, errors.experienceYears && styles.inputError]}
                  placeholder="e.g., 10"
                  keyboardType="numeric"
                  value={doctorForm.experienceYears || '5'}
                  onChangeText={text => setDoctorForm({ ...doctorForm, experienceYears: text })}
                />
                {errors.experienceYears && <Text style={styles.errorText}>{errors.experienceYears}</Text>}

              <View style={styles.modalButtons}>
                <TouchableOpacity 
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={() => {
                    setIsModalVisible(false);
                    setErrors({});
                    setEmergencyDoctorForm({ name: '', specialization: 'MBBS', pin: '' });
                    setDoctorForm({ name: '', pin: '', specialization: 'General', customSpec: '', gender: 'Male', availabilityText: '10:00, 11:30, 14:00', fee: '0', rating: '4.5', experienceYears: '5' });
                  }}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.modalButton, styles.saveButton]}
                  onPress={handleSaveDoctor}
                >
                  <Text style={styles.saveButtonText}>
                    {isEditingEmergency
                      ? (emergencyDoctor ? 'Update' : 'Assign')
                      : (editingDoctor ? 'Update' : 'Add')} Doctor
                  </Text>
                </TouchableOpacity>
              </View>
                  </>
                )}
            </ScrollView>
          </View>
        </View>
      </Modal>
      </SafeAreaView>
    );
  }

}

export default function App() {
  const [loaded, setLoaded] = useState(false);
  
  useEffect(() => {
    // Defer app load to bypass iOS timeout - use longer delay for initialization
    const timer = setTimeout(() => setLoaded(true), 1000);
    return () => clearTimeout(timer);
  }, []);
  
  if (!loaded) {
    return (
      <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f5f7fa' }}>
        <Text style={{ fontSize: 18, color: '#4a5568' }}>🏥 Loading App...</Text>
        <Text style={{ fontSize: 14, color: '#718096', marginTop: 12 }}>Please wait a moment</Text>
      </SafeAreaView>
    );
  }
  
  return <MainApp />;
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    padding: 20, 
    backgroundColor: "#f5f7fa" 
  },
  header: {
    marginBottom: 20,
  },
  headerButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 10,
  },
  homeButton: {
    backgroundColor: '#4299e1',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 6,
    marginRight: 10,
  },
  homeButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  logoutBtn: {
    backgroundColor: '#e53e3e',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 6,
  },
  logoutBtnText: {
    color: 'white',
    fontWeight: '600',
  },
  adminTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2d3748',
    textAlign: 'center'
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  statCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    width: '48%',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statNumber: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#4a5568',
  },
  statLabel: {
    color: '#718096',
    marginTop: 5,
  },
  section: {
    flex: 1,
    marginTop: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2d3748',
    marginBottom: 15,
  },
  addButton: {
    backgroundColor: '#4299e1',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 20,
  },
  addButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 16,
  },
  slotAddRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  addSlotButton: {
    flex: 1,
    backgroundColor: '#edf2f7',
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginRight: 6,
  },
  addSlotButtonSecondary: {
    flex: 1,
    backgroundColor: '#4299e1',
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginLeft: 6,
  },
  addSlotButtonText: {
    color: 'white',
    fontWeight: '700',
  },
  doctorsList: {
    marginBottom: 20,
  },
  doctorCard: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 15,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  doctorInfo: {
    flex: 1,
  },
  doctorName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3748',
    marginBottom: 4,
  },
  doctorSpecialty: {
    color: '#4a5568',
    marginBottom: 4,
  },
  doctorPin: {
    color: '#718096',
    fontSize: 12,
  },
  doctorActions: {
    flexDirection: 'row',
  },
  editButton: {
    backgroundColor: '#48bb78',
    padding: 8,
    borderRadius: 6,
    marginLeft: 8,
    minWidth: 60,
    alignItems: 'center',
  },
  deleteButton: {
    backgroundColor: '#f56565',
    padding: 8,
    borderRadius: 6,
    marginLeft: 8,
    minWidth: 70,
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontWeight: '500',
    fontSize: 12,
  },
  logoutButton: {
    backgroundColor: '#e53e3e',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 10,
  },
  logoutButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    maxHeight: '90%',
  },
  modalScrollContent: {
    paddingBottom: 10,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#2d3748',
    textAlign: 'center',
  },
  label: {
    marginTop: 10,
    marginBottom: 5,
    color: '#4a5568',
    fontWeight: '500',
  },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 12,
    marginBottom: 5,
    backgroundColor: '#fff',
    fontSize: 16,
  },
  inputError: {
    borderColor: '#f56565',
  },
  errorText: {
    color: '#f56565',
    fontSize: 12,
    marginBottom: 10,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    marginBottom: 5,
    overflow: 'hidden',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  modalButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 5,
  },
  cancelButton: {
    backgroundColor: '#e2e8f0',
  },
  saveButton: {
    backgroundColor: '#4299e1',
  },
  cancelButtonText: {
    color: '#4a5568',
    fontWeight: '600',
  },
  saveButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  // Patient styles
  menuCard: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 12,
    marginBottom: 15,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  menuIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  menuTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3748',
    marginBottom: 5,
  },
  menuSubtitle: {
    color: '#718096',
    fontSize: 14,
  },
  selectText: {
    color: '#4299e1',
    marginTop: 5,
    fontWeight: '500',
  },
  bookingForm: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 12,
  },
  genderContainer: {
    flexDirection: 'row',
    marginBottom: 15,
  },
  genderButton: {
    flex: 1,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    marginRight: 10,
    alignItems: 'center',
  },
  genderSelected: {
    backgroundColor: '#4299e1',
    borderColor: '#4299e1',
  },
  genderText: {
    color: '#4a5568',
  },
  genderTextSelected: {
    color: 'white',
    fontWeight: '600',
  },
  confirmButton: {
    backgroundColor: '#48bb78',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 10,
  },
  confirmButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 16,
  },
  appointmentCard: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 10,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  appointmentDoctor: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3748',
    marginBottom: 5,
  },
  appointmentStatus: {
    color: '#4a5568',
    marginBottom: 5,
  },
  appointmentDetail: {
    color: '#718096',
    fontSize: 14,
    marginBottom: 3,
  },
  videoButton: {
    backgroundColor: '#9f7aea',
    padding: 10,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 10,
  },
  videoButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  prescriptionCard: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 10,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  prescriptionDoctor: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2d3748',
    marginBottom: 8,
  },
  prescriptionText: {
    color: '#4a5568',
    marginBottom: 10,
    lineHeight: 20,
  },
  exportButton: {
    backgroundColor: '#ed8936',
    padding: 10,
    borderRadius: 6,
    alignItems: 'center',
  },
  exportButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  emptyText: {
    textAlign: 'center',
    color: '#718096',
    marginTop: 20,
    fontSize: 16,
  },
  // Doctor styles
  doctorAppointmentCard: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  patientInfo: {
    marginBottom: 10,
  },
  patientName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2d3748',
    marginBottom: 5,
  },
  statusBadge: {
    marginTop: 5,
    color: '#4299e1',
    fontWeight: '500',
  },
  statusDone: {
    color: '#48bb78',
  },
  acceptButton: {
    backgroundColor: '#9f7aea',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 15,
  },
  acceptButtonDisabled: {
    backgroundColor: '#cbd5e0',
    opacity: 0.6,
  },
  acceptButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 16,
  },
  prescriptionSection: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#f7fafc',
    borderRadius: 8,
  },
  prescriptionInput: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 12,
    backgroundColor: 'white',
    minHeight: 80,
    marginBottom: 10,
  },
  suggestionsContainer: {
    backgroundColor: 'white',
    borderRadius: 8,
    marginBottom: 10,
    maxHeight: 150,
  },
  suggestionItem: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  suggestionText: {
    color: '#4a5568',
  },
  savePrescriptionButton: {
    backgroundColor: '#48bb78',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  savePrescriptionButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  statusButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 15,
  },
  statusButton: {
    flex: 1,
    padding: 10,
    borderRadius: 6,
    alignItems: 'center',
    marginHorizontal: 3,
  },
  cancelledButton: {
    backgroundColor: '#f56565',
  },
  doneButton: {
    backgroundColor: '#48bb78',
  },
  rescheduledButton: {
    backgroundColor: '#ed8936',
  },
  statusButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 12,
  },
  // Login styles
  row: { 
    flexDirection: "row", 
    justifyContent: "space-around",
    marginVertical: 10,
  },
  role: { 
    fontWeight: "bold",
    padding: 10,
    borderRadius: 5,
    backgroundColor: '#e2e8f0',
  },
  loginCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  loginCardCompact: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 18,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  loginTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#2d3748',
    marginBottom: 10,
  },
  languageRowCompact: {
    flexDirection: 'row',
    marginBottom: 12,
    justifyContent: 'flex-start',
  },
  langPill: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: '#edf2f7',
    marginRight: 8,
  },
  langPillActive: {
    backgroundColor: '#4299e1',
  },
  langPillText: {
    color: '#4a5568',
    fontWeight: '600',
    fontSize: 12,
  },
  langPillTextActive: {
    color: 'white',
    fontWeight: '700',
    fontSize: 12,
  },
  languageRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  langBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    marginRight: 8,
  },
  langBtnActive: {
    backgroundColor: '#4299e1',
    borderColor: '#4299e1',
  },
  langText: {
    color: '#4a5568',
    fontWeight: '500',
  },
  langTextActive: {
    color: 'white',
    fontWeight: '600',
  },
  roleRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  roleChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 20,
    marginRight: 8,
    backgroundColor: 'white',
  },
  roleChipActive: {
    backgroundColor: '#edf2f7',
    borderColor: '#cbd5e0',
  },
  roleChipText: {
    color: '#4a5568',
  },
  roleChipTextActive: {
    color: '#2d3748',
    fontWeight: '600',
  },
  simpleRoleRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  simpleRoleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    alignItems: 'center',
    marginRight: 8,
    backgroundColor: 'white',
  },
  simpleRoleBtnActive: {
    backgroundColor: '#edf2f7',
    borderColor: '#cbd5e0',
  },
  simpleRoleText: {
    color: '#4a5568',
    fontWeight: '600',
  },
  simpleRoleTextActive: {
    color: '#2d3748',
    fontWeight: '700',
  },
  hintText: {
    color: '#718096',
    fontSize: 12,
    marginBottom: 10,
  },
  buttonTextPrimary: {
    color: 'white',
    fontWeight: '600',
  },
  availabilityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginVertical: 8,
  },
  slotChip: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
    backgroundColor: 'white',
  },
  slotChipDisabled: {
    backgroundColor: '#e2e8f0',
    borderColor: '#cbd5e0',
  },
  slotChipActive: {
    backgroundColor: '#4299e1',
    borderColor: '#4299e1',
  },
  slotChipText: {
    color: '#4a5568',
    fontSize: 12,
  },
  slotChipTextActive: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  title: { 
    fontSize: 22, 
    marginBottom: 10,
    fontWeight: 'bold',
    color: '#2d3748',
  },
  // Improved Patient Dashboard Styles
  headerPatient: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerIcon: {
    fontSize: 32,
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2d3748',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#718096',
    marginTop: 2,
  },
  scrollContainer: {
    flex: 1,
  },
  doctorSelectionContainer: {
    padding: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  sectionIconContainer: {
    marginRight: 12,
  },
  sectionIcon: {
    fontSize: 28,
  },
  sectionHeaderText: {
    flex: 1,
  },
  sectionTitleNew: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2d3748',
    marginBottom: 2,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#718096',
  },
  subsectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4a5568',
    marginTop: 20,
    marginBottom: 12,
    paddingHorizontal: 8,
  },
  topMatchCard: {
    backgroundColor: '#f0fff4',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: '#48bb78',
    elevation: 3,
    shadowColor: '#48bb78',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  topMatchBadge: {
    backgroundColor: '#48bb78',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  topMatchBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  topMatchDoctorName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#2d3748',
    marginBottom: 4,
  },
  topMatchSpecialty: {
    fontSize: 16,
    color: '#2f855a',
    fontWeight: '600',
    marginBottom: 16,
  },
  doctorInfoGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  doctorInfoItem: {
    alignItems: 'center',
    flex: 1,
  },
  doctorInfoIcon: {
    fontSize: 20,
    marginBottom: 4,
  },
  doctorInfoValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2d3748',
    marginBottom: 2,
  },
  doctorInfoLabel: {
    fontSize: 11,
    color: '#718096',
    fontWeight: '500',
  },
  availabilitySection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  availabilityLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4a5568',
    marginBottom: 6,
  },
  availabilityTimes: {
    fontSize: 14,
    color: '#2d3748',
    lineHeight: 20,
  },
  bookTopMatchButton: {
    backgroundColor: '#48bb78',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#48bb78',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  bookTopMatchButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  doctorCardImproved: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  doctorCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  doctorCardLeft: {
    flex: 1,
  },
  doctorCardName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#2d3748',
    marginBottom: 4,
  },
  doctorCardSpecialty: {
    fontSize: 14,
    color: '#4299e1',
    fontWeight: '500',
  },
  doctorCardRating: {
    backgroundColor: '#fef5e7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  doctorCardRatingValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#d69e2e',
  },
  doctorCardDetails: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  doctorCardDetail: {
    fontSize: 13,
    color: '#718096',
    marginRight: 16,
  },
  doctorCardFooter: {
    borderTopWidth: 1,
    borderTopColor: '#f7fafc',
    paddingTop: 10,
  },
  tapToBookText: {
    fontSize: 14,
    color: '#4299e1',
    fontWeight: '600',
  },
  backButton: {
    backgroundColor: '#f7fafc',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  backButtonText: {
    color: '#4a5568',
    fontWeight: '600',
    fontSize: 15,
  },
  button: {
    backgroundColor: '#4299e1',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  primaryBtn: {
    backgroundColor: '#4299e1',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  primaryBtnText: {
    color: 'white',
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: '#48bb78',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryBtnText: {
    color: 'white',
    fontWeight: '700',
  },
  // Emergency card styles
  emergencyCard: {
    backgroundColor: '#fff5f5',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#fc8181',
    alignItems: 'center',
  },
  emergencyIcon: {
    fontSize: 48,
    marginBottom: 8,
  },
  emergencyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#c53030',
    marginBottom: 4,
  },
  emergencySubtitle: {
    fontSize: 14,
    color: '#742a2a',
    marginBottom: 12,
  },
  emergencyButton: {
    backgroundColor: '#fc8181',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    elevation: 2,
  },
  emergencyButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  // Video button disabled
  videoButtonDisabled: {
    backgroundColor: '#cbd5e0',
  },
  // Prescription items styles
  prescriptionItemCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  timingCheckboxContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 10,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
    marginBottom: 8,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: '#4299e1',
    borderRadius: 4,
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#4299e1',
  },
  checkboxText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  checkboxLabel: {
    fontSize: 14,
    color: '#4a5568',
  },
  addMedicineButton: {
    backgroundColor: '#e6fffa',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#38b2ac',
  },
  addMedicineButtonText: {
    color: '#38b2ac',
    fontWeight: '600',
  },
  removeMedicineButton: {
    backgroundColor: '#fff5f5',
    padding: 8,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 10,
  },
  removeMedicineButtonText: {
    color: '#e53e3e',
    fontWeight: '600',
    fontSize: 13,
  },
  // Pharmacy availability styles
  pharmacyAvailabilitySection: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#f0fff4',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#9ae6b4',
  },
  pharmacyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#22543d',
    marginBottom: 10,
  },
  pharmacyInfoCard: {
    backgroundColor: '#fff',
    borderRadius: 6,
    padding: 10,
    marginBottom: 8,
  },
  pharmacyName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2d3748',
    marginBottom: 4,
  },
  pharmacyDetail: {
    fontSize: 13,
    color: '#4a5568',
    marginBottom: 2,
  },
  availableMedicinesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2d3748',
    marginTop: 6,
    marginBottom: 4,
  },
  availableMedicine: {
    fontSize: 13,
    color: '#38a169',
    marginLeft: 8,
    marginBottom: 2,
  },
  notAvailableText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#c53030',
    marginBottom: 4,
  },
  // Emergency-only mode styles
  emergencyOnlyCard: {
    backgroundColor: '#2d3748',
    borderRadius: 16,
    padding: 24,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: '#fc8181',
    alignItems: 'center',
  },
  emergencyOnlyIcon: {
    fontSize: 64,
    marginBottom: 12,
  },
  emergencyOnlyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 8,
    textAlign: 'center',
  },
  emergencyOnlySubtitle: {
    fontSize: 14,
    color: '#e2e8f0',
    marginBottom: 20,
    textAlign: 'center',
    lineHeight: 20,
  },
  emergencyOnlyButton: {
    backgroundColor: '#fc8181',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    elevation: 4,
    shadowColor: '#fc8181',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  emergencyOnlyButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  bloodTestContainer: {
    marginTop: 16,
    marginBottom: 8,
    padding: 12,
    backgroundColor: '#fff5f5',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#feb2b2',
  },
  bloodTestSection: {
    marginTop: 16,
    padding: 16,
    backgroundColor: '#fff5f5',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fc8181',
  },
  bloodTestTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#c53030',
    marginBottom: 8,
  },
  bloodTestSubtitle: {
    fontSize: 13,
    color: '#742a2a',
    marginBottom: 12,
  },
  bloodTestOption: {
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#fc8181',
  },
  bloodTestOptionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2d3748',
    marginBottom: 4,
  },
  bloodTestOptionSubtitle: {
    fontSize: 12,
    color: '#718096',
  },
  bloodTestBooked: {
    backgroundColor: '#f0fff4',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#9ae6b4',
  },
  bloodTestBookedTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#22543d',
    marginBottom: 8,
  },
  bloodTestDetail: {
    fontSize: 13,
    color: '#2d3748',
    marginBottom: 4,
  },
  // Language selector
  languagePicker: {
    flexDirection: 'row',
    backgroundColor: '#e2e8f0',
    borderRadius: 6,
    padding: 4,
    marginRight: 10,
  },
  langBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginHorizontal: 2,
    borderRadius: 4,
  },
  langBtnActive: {
    backgroundColor: '#4299e1',
  },
  langBtnText: {
    color: '#4a5568',
    fontWeight: '600',
    fontSize: 12,
  },
  langBtnTextActive: {
    color: 'white',
    fontWeight: '600',
    fontSize: 12,
  },
  // Emergency duty toggle
  emergencyDutyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  emergencyDutyLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2d3748',
  },
  emergencyDutyToggle: {
    backgroundColor: '#cbd5e0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    minWidth: 50,
    alignItems: 'center',
  },
  emergencyDutyActive: {
    backgroundColor: '#f56565',
  },
  emergencyDutyToggleText: {
    color: 'white',
    fontWeight: '700',
    fontSize: 12,
  },
  // Past appointments
  statusCompleted: {
    color: '#22863a',
    fontWeight: '700',
  },
  prescriptionPreview: {
    backgroundColor: '#f7fafc',
    borderLeftWidth: 3,
    borderLeftColor: '#4299e1',
    padding: 10,
    marginTop: 8,
    borderRadius: 4,
  },
  prescriptionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2d3748',
    marginBottom: 5,
  },
});
