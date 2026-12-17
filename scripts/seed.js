const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");

const envPath = path.join(__dirname, "..", ".env.local");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const l of lines) {
    const trimmed = l.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx > -1) {
      const k = trimmed.slice(0, idx).trim();
      let v = trimmed.slice(idx + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error("MONGODB_URI is required in .env.local");
  process.exit(1);
}

async function upsertMany(db, collName, keyField, docs) {
  const coll = db.collection(collName);
  let inserted = 0;
  for (const doc of docs) {
    const filter = Array.isArray(keyField)
      ? Object.fromEntries(keyField.map((k) => [k, doc[k]]))
      : { [keyField]: doc[keyField] };
    const res = await coll.updateOne(
      filter,
      { $setOnInsert: { ...doc, createdAt: doc.createdAt || new Date(), updatedAt: new Date() } },
      { upsert: true }
    );
    if (res.upsertedCount) inserted += 1;
  }
  const total = await coll.countDocuments();
  return { collName, inserted, total };
}

async function seed() {
  console.log("Connecting to MongoDB...");
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const db = mongoose.connection.db;
  console.log("Connected to DB:", db.databaseName);

  const summary = [];
  const salt = bcrypt.genSaltSync(10);
  const demoHash = bcrypt.hashSync("demo123", salt);

  // 1. Users (idempotent upsert)
  summary.push(
    await upsertMany(db, "users", "userId", [
      { userId: "AL002", name: "ANISHA OZARKAR", email: "al002@ateka.local", passwordHash: demoHash, role: "OPERATOR", branchCode: "ALC1", operatingLocation: "Ateka Logistics - ALC1", financialYear: "2026-2027", isActive: true },
      { userId: "DEMO01", name: "DEMO OPERATOR", email: "demo01@ateka.local", passwordHash: demoHash, role: "OPERATOR", branchCode: "MUM", operatingLocation: "MUMBAI CENTRAL", financialYear: "2026-2027", isActive: true },
      { userId: "ADMIN01", name: "SYSTEM ADMINISTRATOR", email: "admin01@ateka.local", passwordHash: demoHash, role: "ADMIN", branchCode: "ALC1", operatingLocation: "Ateka Logistics - ALC1", financialYear: "2026-2027", isActive: true },
      { userId: "MGR01", name: "BRANCH MANAGER", email: "mgr01@ateka.local", passwordHash: demoHash, role: "MANAGER", branchCode: "ALC1", operatingLocation: "Ateka Logistics - ALC1", financialYear: "2026-2027", isActive: true },
      { userId: "ACC01", name: "ACCOUNTS USER", email: "acc01@ateka.local", passwordHash: demoHash, role: "ACCOUNTS", branchCode: "ALC1", operatingLocation: "Ateka Logistics - ALC1", financialYear: "2026-2027", isActive: true },
      { userId: "GUEST01", name: "GUEST VIEWER", email: "guest01@ateka.local", passwordHash: demoHash, role: "GUEST", branchCode: "ALC1", operatingLocation: "Ateka Logistics - ALC1", financialYear: "2026-2027", isActive: true }
    ])
  );

  // 2. Branches
  summary.push(
    await upsertMany(db, "branches", "branchCode", [
      { locationHierarchy: "BRANCH", branchCode: "ALC1", branchName: "Ateka Logistics", state: "Maharashtra", city: "Kalamboli", pincode: "410218", gstin: "27AABCA1234F1Z5", address: "C-342, Dishma Complex, Steel Market, Kalamboli", phone: "9820012345", email: "alc1@ateka.com", isHub: true, isActive: true },
      { locationHierarchy: "HUB", branchCode: "ALC2", branchName: "Bhiwandi Hub", state: "Maharashtra", city: "Bhiwandi", pincode: "421302", gstin: "27AABCA1234F1Z5", address: "Bhiwandi Logistics Park", isHub: true, isActive: true },
      { locationHierarchy: "BRANCH", branchCode: "ALC3", branchName: "Pune Hub", state: "Maharashtra", city: "Pune", pincode: "411026", gstin: "27AABCA1234F1Z5", address: "Chakan MIDC", isHub: false, isActive: true },
      { locationHierarchy: "BRANCH", branchCode: "MUM", branchName: "MUMBAI CENTRAL", state: "Maharashtra", city: "Mumbai", pincode: "400001", isHub: true, isActive: true },
      { locationHierarchy: "BRANCH", branchCode: "DEL", branchName: "DELHI REGIONAL", state: "Delhi", city: "Delhi", pincode: "110001", isHub: true, isActive: true },
      { locationHierarchy: "BRANCH", branchCode: "BLR", branchName: "BANGALORE MAIN", state: "Karnataka", city: "Bangalore", pincode: "560001", isHub: false, isActive: true },
      { locationHierarchy: "BRANCH", branchCode: "PUN", branchName: "PUNE HUB", state: "Maharashtra", city: "Pune", pincode: "411001", isHub: false, isActive: true }
    ])
  );

  // 3. Vendor GST Registrations (collection was empty)
  summary.push(
    await upsertMany(db, "vendorgsts", "partyCode", [
      { partyCode: "ARC001", partyName: "ATEKA ROAD CARRIER", gstNo: "27AABCA1234R1Z1", panNo: "AABCA1234R", stateCode: "27", stateName: "27 - MAHARASHTRA", city: "Kalamboli", pinCode: "410218", contactPerson: "RAMESH NAIR", mobNo: "9876500001", address: "Steel Market, Kalamboli, Navi Mumbai", isActive: true },
      { partyCode: "V00002", partyName: "SHREE GANESH LOGISTICS", gstNo: "27AABCG5678K1Z4", panNo: "AABCG5678K", stateCode: "27", stateName: "27 - MAHARASHTRA", city: "Mumbai", pinCode: "400001", contactPerson: "GANESH KULKARNI", mobNo: "9811122233", address: "Andheri East, Mumbai", isActive: true },
      { partyCode: "V00009", partyName: "ANISHA OZARKAR FLEET", gstNo: "27AGTPO8684R1Z9", panNo: "AGTPO8684R", stateCode: "27", stateName: "27 - MAHARASHTRA", city: "Navi Mumbai", pinCode: "400703", contactPerson: "ANISHA OZARKAR", mobNo: "9820012345", address: "Sector 15, Vashi, Navi Mumbai", isActive: true },
      { partyCode: "V00046", partyName: "A S MOTORS", gstNo: "27ABJFA8327Q1Z2", panNo: "ABJFA8327Q", stateCode: "27", stateName: "27 - MAHARASHTRA", city: "Bhiwandi", pinCode: "421302", contactPerson: "ASIF SHAIKH", mobNo: "9820111222", address: "Thane Bhiwandi Bypass", isActive: true },
      { partyCode: "VEN005", partyName: "OM LOGISTICS FLEET", gstNo: "07AAABO5678K1Z3", panNo: "AAABO5678K", stateCode: "07", stateName: "07 - DELHI", city: "New Delhi", pinCode: "110020", contactPerson: "KULDEEP SINGH", mobNo: "9811022334", address: "Okhla Industrial Area Phase 2", isActive: true }
    ])
  );

  // 4. Driving Licences (collection was not seeded)
  summary.push(
    await upsertMany(db, "drivinglicences", "licence", [
      { fullName: "RAJESH KUMAR YADAV", licence: "MH0220160049281", licenceValidFrom: "14-04-2016", licenceValidTo: "13-04-2031", dateOfBirth: "12-08-1988", address1: "FLAT 12, SHANTI NAGAR", address2: "ANDHERI WEST", address3: "MUMBAI - 400058", vehicleClasses: "LMV, TRANS, HMV", rto: "MH02 - MUMBAI WEST", status: "ACTIVE" },
      { fullName: "RAMESH PATIL", licence: "MH0420140077122", licenceValidFrom: "01-06-2014", licenceValidTo: "31-05-2029", dateOfBirth: "05-03-1985", address1: "B-204, SECTOR 15", address2: "VASHI", address3: "NAVI MUMBAI - 400703", vehicleClasses: "LMV, HMV", rto: "MH04 - THANE", status: "ACTIVE" },
      { fullName: "SURESH YADAV", licence: "MH1220180033411", licenceValidFrom: "20-01-2018", licenceValidTo: "19-01-2033", dateOfBirth: "22-11-1990", address1: "NEAR MARKET YARD", address2: "HADAPSAR", address3: "PUNE - 411028", vehicleClasses: "LMV", rto: "MH12 - PUNE", status: "ACTIVE" },
      { fullName: "VIJAY MORE", licence: "MH0420190088991", licenceValidFrom: "10-09-2019", licenceValidTo: "09-09-2034", dateOfBirth: "15-07-1992", address1: "ROOM 8, LABOUR CAMP", address2: "KALAMBOLI", address3: "RAIGAD - 410218", vehicleClasses: "LMV, TRANS", rto: "MH04 - THANE", status: "ACTIVE" }
    ])
  );

  // 5. Email Config
  summary.push(
    await upsertMany(db, "emailconfigs", "configKey", [
      { configKey: "DEFAULT", hostName: "smtp.office365.com", portNo: "587" }
    ])
  );

  // 6. Docket Numbers (covering all 4 statuses: AVAILABLE, RESERVED, ASSIGNED, CANCELLED)
  summary.push(
    await upsertMany(db, "docketnumbers", "docketNo", [
      { docketNo: "ALC1269001", seriesPrefix: "ALC126", sequenceNo: 9001, branchCode: "ALC1", status: "AVAILABLE", notes: "Ready for allocation" },
      { docketNo: "ALC1269002", seriesPrefix: "ALC126", sequenceNo: 9002, branchCode: "ALC1", status: "AVAILABLE", notes: "Ready for allocation" },
      { docketNo: "ALC1269003", seriesPrefix: "ALC126", sequenceNo: 9003, branchCode: "ALC1", status: "RESERVED", notes: "Reserved for priority booking" },
      { docketNo: "ALC1269004", seriesPrefix: "ALC126", sequenceNo: 9004, branchCode: "ALC1", status: "ASSIGNED", assignedToCnId: "ALC1269004", assignedAt: new Date(), notes: "Assigned to workflow CN" },
      { docketNo: "ALC1269005", seriesPrefix: "ALC126", sequenceNo: 9005, branchCode: "ALC1", status: "CANCELLED", notes: "Cancelled stationery leaf" }
    ])
  );

  // 7. Consignments covering EVERY workflow status (DRAFT, DOCKET_ALLOCATED, BOOKED, IN_TRANSIT, ARRIVED, DELIVERED, BILLED, CANCELLED)
  summary.push(
    await upsertMany(db, "consignments", "docketNo", [
      {
        docketNo: "ALC1269004",
        bookingDate: new Date("2026-12-10"),
        bookingType: "NORMAL",
        bookingBranch: "ALC1",
        billingParty: "TATA MOTORS LTD",
        paymentBasis: "TBB",
        serviceType: "FTL",
        serviceFtl: "32 FT SXL",
        fromLocation: "BHIWANDI",
        toLocation: "DELHI",
        vehicleNo: "MH04AB1234",
        driverPhone: "9820012345",
        consignor: { name: "TATA MOTORS LOGISTICS", address: "Bhiwandi Hub", city: "THANE", pincode: "421302" },
        consignee: { name: "MARUTI DEPOT", address: "Udyog Vihar, Gurugram", city: "GURUGRAM", pincode: "122015", phone: "9811001122" },
        packageDetails: { packageType: "BOX", productDescription: "AUTO COMPONENTS", packagesCount: 60, actualWeight: 4200, chargedWeight: 4500 },
        financials: { freightAmount: 42000, loadingCharge: 1500, subTotal: 43500, gstRate: 5, gstAmount: 2175, grandTotal: 45675 },
        tripSheetNo: "TS-WF-9001",
        status: "IN_TRANSIT"
      },
      {
        docketNo: "ALC1269006",
        bookingDate: new Date("2026-12-08"),
        bookingType: "NORMAL",
        bookingBranch: "ALC1",
        billingParty: "RELIANCE INDUSTRIES LTD",
        paymentBasis: "PAID",
        serviceType: "FTL",
        serviceFtl: "20 FT CONTAINER",
        fromLocation: "MUMBAI",
        toLocation: "PUNE",
        vehicleNo: "MH12CD5678",
        driverPhone: "9820054321",
        consignor: { name: "RELIANCE POLYMERS", address: "Patalganga", city: "RAIGAD" },
        consignee: { name: "PUNE ASSEMBLY PLANT", address: "Chakan MIDC", city: "PUNE", phone: "9822003344" },
        packageDetails: { packageType: "DRUM", productDescription: "INDUSTRIAL RESIN", packagesCount: 30, actualWeight: 3800, chargedWeight: 4000 },
        financials: { freightAmount: 18500, loadingCharge: 500, subTotal: 19000, gstRate: 5, gstAmount: 950, grandTotal: 19950 },
        tripSheetNo: "TS-WF-9002",
        status: "ARRIVED"
      },
      {
        docketNo: "ALC1269007",
        bookingDate: new Date("2026-12-05"),
        bookingType: "NORMAL",
        bookingBranch: "ALC1",
        billingParty: "MAHINDRA & MAHINDRA",
        paymentBasis: "TO_PAY",
        serviceType: "FTL",
        serviceFtl: "32 FT SXL",
        fromLocation: "PUNE",
        toLocation: "BANGALORE",
        vehicleNo: "MH04AB1234",
        driverPhone: "9820012345",
        consignor: { name: "MAHINDRA CHAKAN", address: "Chakan", city: "PUNE" },
        consignee: { name: "BANGALORE LOGISTICS HUB", address: "Peenya", city: "BANGALORE", phone: "9845005566" },
        packageDetails: { packageType: "PALLET", productDescription: "ENGINE ASSEMBLIES", packagesCount: 24, actualWeight: 6100, chargedWeight: 6500 },
        financials: { freightAmount: 54000, loadingCharge: 1000, subTotal: 55000, gstRate: 5, gstAmount: 2750, grandTotal: 57750 },
        tripSheetNo: "TS-WF-9003",
        podUrl: "/images/atteka_logo-removebg-preview.png",
        status: "DELIVERED"
      },
      {
        docketNo: "ALC1269008",
        bookingDate: new Date("2026-12-04"),
        bookingType: "NORMAL",
        bookingBranch: "ALC1",
        billingParty: "LARSEN & TOUBRO",
        paymentBasis: "TBB",
        serviceType: "FTL",
        fromLocation: "MUMBAI",
        toLocation: "AHMEDABAD",
        vehicleNo: "DL01EF9988",
        consignor: { name: "L&T POWAI", city: "MUMBAI" },
        consignee: { name: "L&T HAZIRA", city: "SURAT" },
        packageDetails: { packageType: "CRATE", productDescription: "SWITCHGEAR PANELS", packagesCount: 10, actualWeight: 2500, chargedWeight: 2500 },
        financials: { freightAmount: 22000, loadingCharge: 0, subTotal: 22000, gstRate: 5, gstAmount: 1100, grandTotal: 23100 },
        status: "DOCKET_ALLOCATED"
      },
      {
        docketNo: "ALC1269009",
        bookingDate: new Date("2026-12-02"),
        bookingType: "NORMAL",
        bookingBranch: "ALC1",
        billingParty: "TATA MOTORS LTD",
        paymentBasis: "TBB",
        serviceType: "FTL",
        fromLocation: "MUMBAI",
        toLocation: "DELHI",
        consignor: { name: "TATA MOTORS", city: "MUMBAI" },
        consignee: { name: "TEST RECEIVER", city: "DELHI" },
        packageDetails: { packageType: "BOX", productDescription: "CANCELLED ORDER", packagesCount: 5, actualWeight: 500, chargedWeight: 500 },
        financials: { freightAmount: 8000, loadingCharge: 0, subTotal: 8000, gstRate: 5, gstAmount: 400, grandTotal: 8400 },
        status: "CANCELLED",
        exceptionalRemark: "Cancelled by consignor before dispatch"
      }
    ])
  );

  // 8. TripSheets (workflow states for Trip, THC, Pickup PDC, Delivery PDC)
  summary.push(
    await upsertMany(db, "tripsheets", "tripSheetNo", [
      {
        tripSheetNo: "TS-WF-9001",
        sheetKind: "TRIP",
        customerName: "TATA MOTORS LTD",
        tripDate: new Date("2026-12-10"),
        location: "ALC1",
        advancePayableBranch: "ALC1",
        vendorName: "ATEKA ROAD CARRIER",
        vendorCode: "ARC001",
        vehicleNo: "MH04AB1234",
        vehicleType: "32 FT SXL",
        pickupLocation: "BHIWANDI",
        deliveryLocation: "DELHI",
        driverName: "RAJESH KUMAR YADAV",
        driverMobile: "9820012345",
        freight: 42000,
        advanceAmt: 12000,
        balanceAmt: 30000,
        pdcAmount: 42000,
        startKm: 41200,
        dockets: [{ docketNo: "ALC1269004", consignorName: "TATA MOTORS LOGISTICS", consigneeName: "MARUTI DEPOT", pkgsLoad: 60, pkgsTotal: 60, weightLoad: 4500, weightTotal: 4500 }],
        status: "IN_TRANSIT"
      },
      {
        tripSheetNo: "TS-WF-9002",
        sheetKind: "TRIP",
        customerName: "RELIANCE INDUSTRIES LTD",
        tripDate: new Date("2026-12-08"),
        location: "ALC1",
        advancePayableBranch: "ALC1",
        vendorName: "SHREE GANESH LOGISTICS",
        vendorCode: "V00002",
        vehicleNo: "MH12CD5678",
        vehicleType: "20 FT CONTAINER",
        pickupLocation: "MUMBAI",
        deliveryLocation: "PUNE",
        driverName: "RAMESH PATIL",
        driverMobile: "9820054321",
        freight: 18500,
        advanceAmt: 5000,
        balanceAmt: 13500,
        pdcAmount: 18500,
        startKm: 28100,
        endKm: 28265,
        dockets: [{ docketNo: "ALC1269006", consignorName: "RELIANCE POLYMERS", consigneeName: "PUNE ASSEMBLY PLANT", pkgsLoad: 30, pkgsTotal: 30, weightLoad: 4000, weightTotal: 4000 }],
        status: "COMPLETED"
      },
      {
        tripSheetNo: "TS-WF-9003",
        sheetKind: "TRIP",
        customerName: "MAHINDRA & MAHINDRA",
        tripDate: new Date("2026-12-05"),
        location: "ALC3",
        advancePayableBranch: "ALC1",
        vendorName: "OM LOGISTICS FLEET",
        vendorCode: "VEN005",
        vehicleNo: "MH04AB1234",
        vehicleType: "32 FT SXL",
        pickupLocation: "PUNE",
        deliveryLocation: "BANGALORE",
        driverName: "VIJAY MORE",
        driverMobile: "9820099887",
        freight: 54000,
        advanceAmt: 15000,
        balanceAmt: 39000,
        pdcAmount: 54000,
        startKm: 40100,
        endKm: 40940,
        dockets: [{ docketNo: "ALC1269007", consignorName: "MAHINDRA CHAKAN", consigneeName: "BANGALORE LOGISTICS HUB", pkgsLoad: 24, pkgsTotal: 24, weightLoad: 6500, weightTotal: 6500 }],
        status: "COMPLETED"
      }
    ])
  );

  // 9. Trip Settlements (collection was 0!)
  summary.push(
    await upsertMany(db, "tripsettlements", "documentNo", [
      {
        documentNo: "TSET-2026-0001",
        tripsheetNo: "TS-WF-9002",
        documentDate: new Date("2026-12-09"),
        vehicleNo: "MH12CD5678",
        driverName: "RAMESH PATIL",
        branch: "ALC1",
        route: "MUMBAI - PUNE",
        fromLocation: "MUMBAI",
        toLocation: "PUNE",
        tripClosedDate: new Date("2026-12-09"),
        tripSettlementDate: new Date("2026-12-09"),
        grossFreight: 18500,
        advancePaid: 5000,
        dieselExpense: 4200,
        tollExpense: 650,
        foodingExpense: 400,
        borderNakaCharges: 0,
        loadingExpense: 300,
        unloadingLabor: 300,
        rtoCharges: 0,
        parkingExpense: 150,
        repairMaintenance: 0,
        driverIncentive: 800,
        otherExpense: 0,
        lateDelivery: 0,
        penalty: 0,
        openingBalance: 0,
        tripExpense: 6800,
        totalAmount: 6800,
        cashReceivedPaid: 1800,
        balanceAmount: 0,
        netPayable: 1800,
        advances: [{ voucherNumber: "ADV-WF-9002", voucherDate: "2026-12-08", voucherType: "Cash Advance", openingKm: 28100, closingKm: 28265, totalKm: 165, amount: 5000 }],
        remark: "Settled clean MUM-PUN run",
        status: "SETTLED",
        preparedBy: "AL002"
      },
      {
        documentNo: "TSET-2026-0002",
        tripsheetNo: "TS-WF-9003",
        documentDate: new Date("2026-12-07"),
        vehicleNo: "MH04AB1234",
        driverName: "VIJAY MORE",
        branch: "ALC1",
        route: "PUNE - BANGALORE",
        fromLocation: "PUNE",
        toLocation: "BANGALORE",
        tripClosedDate: new Date("2026-12-07"),
        tripSettlementDate: new Date("2026-12-07"),
        grossFreight: 54000,
        advancePaid: 15000,
        dieselExpense: 18400,
        tollExpense: 2650,
        foodingExpense: 1200,
        borderNakaCharges: 800,
        loadingExpense: 500,
        unloadingLabor: 500,
        rtoCharges: 400,
        parkingExpense: 300,
        repairMaintenance: 950,
        driverIncentive: 2500,
        otherExpense: 0,
        lateDelivery: 0,
        penalty: 0,
        openingBalance: 0,
        tripExpense: 28200,
        totalAmount: 28200,
        cashReceivedPaid: 13200,
        balanceAmount: 0,
        netPayable: 13200,
        advances: [{ voucherNumber: "ADV-WF-9003", voucherDate: "2026-12-05", voucherType: "Diesel + Cash", qty: 195, rate: 94.36, fuelType: "Diesel", openingKm: 40100, closingKm: 40940, totalKm: 840, amount: 15000 }],
        remark: "Settled PUN-BLR corridor trip",
        status: "SETTLED",
        preparedBy: "AL002"
      }
    ])
  );

  // 10. Customer Bills (add SUBMITTED & CANCELLED & IRN-CANCELLED states for complete workflow coverage)
  summary.push(
    await upsertMany(db, "customerbills", "billNumber", [
      {
        billNumber: "BLALC1269001",
        billDate: new Date("2026-12-08"),
        customerCode: "CUST-001",
        customerName: "TATA MOTORS LTD",
        customerGstin: "27AAACT2727Q1ZW",
        partyAddress: "Mumbai Central",
        destinationAddress: "Mumbai",
        city: "Mumbai",
        pinCode: "400001",
        sacCode: "996511",
        gstPercent: 5,
        collectionBranch: "ALC1",
        billingBranch: "ALC1",
        gstBranch: "ALC1",
        billType: "Freight Bill",
        consignments: ["ALC1269004"],
        totalFreight: 43500,
        taxAmount: 2175,
        cgst: 1087.5,
        sgst: 1087.5,
        igst: 0,
        grandTotal: 45675,
        irnDetails: {
          irn: "a1b2c3d4e5f60718293a4b5c6d7e8f9011223344556677889900aabbccddeeff",
          ackNo: "122610009001",
          ackDate: new Date("2026-12-08"),
          status: "GENERATED",
          isSimulated: true
        },
        status: "SUBMITTED",
        preparedBy: "AL002"
      },
      {
        billNumber: "BLALC1269002",
        billDate: new Date("2026-12-06"),
        customerCode: "CUST-002",
        customerName: "RELIANCE INDUSTRIES LTD",
        customerGstin: "27AAACR5055K1Z8",
        sacCode: "996511",
        gstPercent: 5,
        collectionBranch: "ALC1",
        billingBranch: "ALC1",
        billType: "Freight Bill",
        consignments: ["ALC1269006"],
        totalFreight: 19000,
        taxAmount: 950,
        cgst: 475,
        sgst: 475,
        igst: 0,
        grandTotal: 19950,
        irnDetails: {
          irn: "ffeeddccbbaa0099887766554433221109f8e7d6c5b4a39281706f5e4d3c2b1a",
          ackNo: "122610009002",
          ackDate: new Date("2026-12-06"),
          status: "CANCELLED",
          isSimulated: true
        },
        status: "CANCELLED",
        remark: "Cancelled for rate revision",
        preparedBy: "AL002"
      }
    ])
  );

  // 11. GST Operations (collection was 0!)
  summary.push(
    await upsertMany(db, "gstoperations", "referenceDocNumber", [
      {
        referenceDocNumber: "BLALC1269001",
        gstin: "27AAACT2727Q1ZW",
        operationType: "E_INVOICE_IRN",
        irnNumber: "a1b2c3d4e5f60718293a4b5c6d7e8f9011223344556677889900aabbccddeeff",
        ackNumber: "122610009001",
        status: "GENERATED",
        isSimulated: true,
        responsePayload: { docNo: "BLALC1269001", status: "GENERATED" }
      },
      {
        referenceDocNumber: "BLALC1269002",
        gstin: "27AAACR5055K1Z8",
        operationType: "CANCEL_IRN",
        irnNumber: "ffeeddccbbaa0099887766554433221109f8e7d6c5b4a39281706f5e4d3c2b1a",
        ackNumber: "122610009002",
        status: "CANCELLED",
        isSimulated: true,
        responsePayload: { docNo: "BLALC1269002", reason: "Duplicate" }
      }
    ])
  );

  // 12. Money Receipt with TDS deducted (tdsDeducted > 0 was 0!)
  summary.push(
    await upsertMany(db, "moneyreceipts", "mrNumber", [
      {
        mrNumber: "MR-ALC1-9001",
        mrDate: new Date("2026-12-10"),
        customerCode: "CUST-001",
        customerName: "TATA MOTORS LTD",
        allocatedBills: [{ billNumber: "BLALC1269001", amount: 44805, rebate: 0 }],
        paymentMode: "NEFT",
        referenceNumber: "UTR9988776655",
        totalReceived: 44805,
        tdsDeducted: 870,
        rebateDiscount: 0,
        remarks: "2% TDS u/s 194C deducted by customer",
        meta: { branch: "ALC1", panNo: "AAACT2727Q", bankAccount: "HDFC" }
      }
    ])
  );

  // 13. Balanced Ledger Entries for TripSettlements & TDS Receipt so Final Accounts + Reports have rich live data
  summary.push(
    await upsertMany(db, "ledgerentries", ["entryNumber", "accountCode"], [
      { entryNumber: "JRN-TSET-9001-EXP", entryDate: new Date("2026-12-09"), referenceType: "EXPENSE", referenceId: "TSET-2026-0001", accountCode: "TRIPEXP", accountName: "Vehicle & Driver Trip Expense", accountGroup: "Direct Expenses", debit: 6800, credit: 0, narration: "Trip expenses for TS-WF-9002 (MH12CD5678)", branchCode: "ALC1", financialYear: "2026-2027" },
      { entryNumber: "JRN-TSET-9001-EXP", entryDate: new Date("2026-12-09"), referenceType: "EXPENSE", referenceId: "TSET-2026-0001", accountCode: "CASH", accountName: "Cash on Hand", accountGroup: "Current Assets", debit: 0, credit: 6800, narration: "Trip settlement cash payout TS-WF-9002", branchCode: "ALC1", financialYear: "2026-2027" },
      { entryNumber: "JRN-TSET-9002-EXP", entryDate: new Date("2026-12-07"), referenceType: "EXPENSE", referenceId: "TSET-2026-0002", accountCode: "TRIPEXP", accountName: "Vehicle & Driver Trip Expense", accountGroup: "Direct Expenses", debit: 28200, credit: 0, narration: "Trip expenses for TS-WF-9003 (MH04AB1234)", branchCode: "ALC1", financialYear: "2026-2027" },
      { entryNumber: "JRN-TSET-9002-EXP", entryDate: new Date("2026-12-07"), referenceType: "EXPENSE", referenceId: "TSET-2026-0002", accountCode: "HDFC", accountName: "HDFC Bank Operating A/c", accountGroup: "Bank Accounts", debit: 0, credit: 28200, narration: "Trip settlement bank payout TS-WF-9003", branchCode: "ALC1", financialYear: "2026-2027" },
      { entryNumber: "JRN-BILL-9001", entryDate: new Date("2026-12-08"), referenceType: "BILL", referenceId: "BLALC1269001", accountCode: "DEBTORS", accountName: "Sundry Debtors (Receivables) - TATA MOTORS LTD", accountGroup: "Current Assets", debit: 45675, credit: 0, narration: "Freight Bill BLALC1269001", branchCode: "ALC1", financialYear: "2026-2027" },
      { entryNumber: "JRN-BILL-9001", entryDate: new Date("2026-12-08"), referenceType: "BILL", referenceId: "BLALC1269001", accountCode: "FREIGHTINC", accountName: "Freight Income (Direct)", accountGroup: "Direct Revenue", debit: 0, credit: 43500, narration: "Freight Revenue BLALC1269001", branchCode: "ALC1", financialYear: "2026-2027" },
      { entryNumber: "JRN-BILL-9001", entryDate: new Date("2026-12-08"), referenceType: "BILL", referenceId: "BLALC1269001", accountCode: "GSTOUT", accountName: "GST Output Tax Payable (18%)", accountGroup: "Current Liabilities", debit: 0, credit: 2175, narration: "GST Output BLALC1269001", branchCode: "ALC1", financialYear: "2026-2027" },
      { entryNumber: "JRN-MR-9001", entryDate: new Date("2026-12-10"), referenceType: "MR", referenceId: "MR-ALC1-9001", accountCode: "HDFC", accountName: "HDFC Bank Operating A/c", accountGroup: "Bank Accounts", debit: 44805, credit: 0, narration: "MR-ALC1-9001 collection", branchCode: "ALC1", financialYear: "2026-2027" },
      { entryNumber: "JRN-MR-9001", entryDate: new Date("2026-12-10"), referenceType: "MR", referenceId: "MR-ALC1-9001", accountCode: "TDSREC", accountName: "TDS Receivable (Tax Deducted by Customer)", accountGroup: "Current Assets", debit: 870, credit: 0, narration: "TDS 2% u/s 194C MR-ALC1-9001", branchCode: "ALC1", financialYear: "2026-2027" },
      { entryNumber: "JRN-MR-9001", entryDate: new Date("2026-12-10"), referenceType: "MR", referenceId: "MR-ALC1-9001", accountCode: "DEBTORS", accountName: "Sundry Debtors (Receivables) - TATA MOTORS LTD", accountGroup: "Current Assets", debit: 0, credit: 45675, narration: "Settled BLALC1269001 via MR-ALC1-9001", branchCode: "ALC1", financialYear: "2026-2027" }
    ])
  );

  // 14. CRM Leads, Activities, Visits & Quotations (all 4 were empty!)
  summary.push(
    await upsertMany(db, "crmleads", "leadCode", [
      { leadCode: "L00001", companyName: "RELIANCE RETAIL LTD", contactPerson: "RAHUL SHARMA", phone: "9820110022", email: "rahul@relianceretail.example", origin: "BHIWANDI", destination: "DELHI", estimatedWeight: "14.0 MT", inquiryDate: "2026-12-11", status: "QUALIFIED", source: "Inbox" },
      { leadCode: "L00002", companyName: "TATA MOTORS SPARE PARTS", contactPerson: "VIKRAM SHAH", phone: "9833019283", email: "vikram@tatamotors.example", origin: "PUNE", destination: "BANGALORE", estimatedWeight: "8.5 MT", inquiryDate: "2026-12-10", status: "CONTACTED", source: "Inbox" },
      { leadCode: "L00003", companyName: "SUNIL GARMENTS", contactPerson: "SUNIL MEHTA", phone: "9820199482", email: "sunil@sunilgarments.example", origin: "MUMBAI", destination: "DELHI", estimatedWeight: "4.5 MT", inquiryDate: "2026-12-09", status: "NEW", source: "Inbox" },
      { leadCode: "L00004", companyName: "APEX CHEM TRADE", contactPerson: "ANITA DESAI", phone: "9819223344", email: "anita@apexchem.example", origin: "BHIWANDI", destination: "AHMEDABAD", estimatedWeight: "12.0 MT", inquiryDate: "2026-12-08", status: "CONVERTED", source: "Referral" }
    ])
  );

  summary.push(
    await upsertMany(db, "crmactivities", "activityCode", [
      { activityCode: "ACT0001", scheduledTime: "10:30 AM", scheduledDate: "2026-12-17", title: "Corridor Line-Haul Dispatch Check", activityType: "Operations", description: "ALC1 Fleet departure check for Delhi NCR Hub (MH04AB1234)", branch: "ALC1", status: "SCHEDULED" },
      { activityCode: "ACT0002", scheduledTime: "02:00 PM", scheduledDate: "2026-12-17", title: "Consignor Payment Review", activityType: "Finance", description: "Reconciliation of outstanding bills and TDS certificates for Corporate accounts", branch: "ALC1", status: "SCHEDULED" },
      { activityCode: "ACT0003", scheduledTime: "04:30 PM", scheduledDate: "2026-12-17", title: "Delivery PDC & POD Audit", activityType: "Delivery", description: "Confirmation of scanned POD uploads for Bhiwandi & Pune dispatches", branch: "ALC2", status: "COMPLETED" },
      { activityCode: "ACT0004", scheduledTime: "11:15 AM", scheduledDate: "2026-12-18", title: "Contract Rate Renewal Call", activityType: "Sales", description: "Follow up on Q1 FTL lane quotation with Reliance Retail Logistics", branch: "ALC1", status: "SCHEDULED" }
    ])
  );

  summary.push(
    await upsertMany(db, "crmvisits", ["leadCode", "visitDateTime"], [
      { leadCode: "L00001", customerName: "RELIANCE RETAIL LTD", contactPerson: "RAHUL SHARMA", prospectStatus: "NEGOTIATION", visitDateTime: "2026-12-10 11:00", visitRemark: "Discussed 32 FT SXL monthly commitment for MUM-DEL lane", nextVisitDateTime: "2026-12-19 15:00", conveyanceExpenses: 450 },
      { leadCode: "L00002", customerName: "TATA MOTORS SPARE PARTS", contactPerson: "VIKRAM SHAH", prospectStatus: "PROSPECT", visitDateTime: "2026-12-09 14:30", visitRemark: "Collected route volume sheet for Chakan to Peenya", nextVisitDateTime: "2026-12-20 11:30", conveyanceExpenses: 320 },
      { leadCode: "L00004", customerName: "APEX CHEM TRADE", contactPerson: "ANITA DESAI", prospectStatus: "CLOSED_WON", visitDateTime: "2026-12-05 16:00", visitRemark: "Signed annual FTL rate contract", nextVisitDateTime: "", conveyanceExpenses: 250 }
    ])
  );

  summary.push(
    await upsertMany(db, "crmquotations", ["customerCode", "contractFrom"], [
      {
        customerName: "TATA MOTORS LTD",
        customerCode: "CUST-001",
        contractFrom: "2026-04-01",
        contractTo: "2027-03-31",
        quotedBy: "ANISHA OZARKAR",
        lines: [
          { serviceType: "FTL", fromLocation: "BHIWANDI", toLocation: "DELHI", vehicleType: "32 FT CONTAINER VEHICLE", rate: 42000, approxKm: 1410, trip: "ONE WAY" },
          { serviceType: "FTL", fromLocation: "PUNE", toLocation: "BANGALORE", vehicleType: "32FT MXL", rate: 54000, approxKm: 840, trip: "ONE WAY" }
        ]
      },
      {
        customerName: "RELIANCE INDUSTRIES LTD",
        customerCode: "CUST-002",
        contractFrom: "2026-04-01",
        contractTo: "2027-03-31",
        quotedBy: "ANISHA OZARKAR",
        lines: [
          { serviceType: "FTL", fromLocation: "MUMBAI", toLocation: "PUNE", vehicleType: "20 MT CONTAINER", rate: 18500, approxKm: 165, trip: "ONE WAY" },
          { serviceType: "FTL", fromLocation: "MUMBAI", toLocation: "AHMEDABAD", vehicleType: "22 FEET CONTAINER", rate: 26500, approxKm: 530, trip: "ONE WAY" }
        ]
      }
    ])
  );

  // 15. Masters: Docket Series Configs, Customers, Customer GSTs, Vendors, Vehicles, Routes, FTL Types, Employees
  summary.push(
    await upsertMany(db, "docketseriesconfigs", "seriesKey", [
      { seriesKey: "LOGISTICS", prefix: "ALC126", padLength: 4, nextSequence: 25, branchCode: "ALC1", isActive: true, description: "Ateka Logistics CN Series" },
      { seriesKey: "ROAD_CARRIER", prefix: "ARC126", padLength: 4, nextSequence: 12, branchCode: "ARC1", isActive: true, description: "Ateka Road Carrier CN Series" }
    ])
  );

  summary.push(
    await upsertMany(db, "customers", "customerCode", [
      { customerCode: "CUST-001", name: "TATA MOTORS LTD", gstin: "27AAACT2727Q1ZW", customerType: "CORPORATE", creditLimit: 500000, creditPeriod: 30, address: "Mumbai Central", city: "MUMBAI", state: "Maharashtra", pincode: "400001", isActive: true },
      { customerCode: "CUST-002", name: "RELIANCE INDUSTRIES LTD", gstin: "27AAACR5055K1Z8", customerType: "CORPORATE", creditLimit: 500000, creditPeriod: 30, address: "Maker Chambers IV, Nariman Point", city: "MUMBAI", state: "Maharashtra", pincode: "400021", isActive: true },
      { customerCode: "P000002", name: "EXPEDITORS INTERNATIONAL (INDIA) PRIVATE LIMITED", gstin: "27AAACE1795K2ZC", customerType: "CORPORATE", creditLimit: 1000000, creditPeriod: 45, address: "501 TECHNIPLEX - I, S.V. ROAD, GOREGAON WEST", city: "MUMBAI", state: "Maharashtra", pincode: "400062", isActive: true },
      { customerCode: "CUS1001", name: "NORTHBOUND FREIGHT PVT LTD", gstin: "27AABCN1001A1Z5", customerType: "CORPORATE", creditLimit: 500000, creditPeriod: 30, address: "Plot 12, MIDC Bhosari, Pune", city: "PUNE", state: "Maharashtra", pincode: "411026", isActive: true },
      { customerCode: "CUS1002", name: "METRO LOGISTICS PARTNERS", gstin: "27AABCM1002B1Z8", customerType: "CORPORATE", creditLimit: 300000, creditPeriod: 30, address: "Warehouse 4, Bhiwandi Industrial Area", city: "BHIWANDI", state: "Maharashtra", pincode: "421302", isActive: true },
      { customerCode: "CUS1003", name: "COASTAL CARGO SOLUTIONS", gstin: "24AABCC1003C1Z2", customerType: "CORPORATE", creditLimit: 250000, creditPeriod: 30, address: "Near ICD, Ahmedabad", city: "AHMEDABAD", state: "Gujarat", pincode: "382330", isActive: true },
      { customerCode: "CUS1004", name: "GATEWAY DISTRIBUTION CO", gstin: "29AABCG1004D1Z6", customerType: "CORPORATE", creditLimit: 400000, creditPeriod: 30, address: "Whitefield Logistics Park, Bengaluru", city: "BENGALURU", state: "Karnataka", pincode: "560066", isActive: true }
    ])
  );

  summary.push(
    await upsertMany(db, "vendors", "vendorCode", [
      { vendorCode: "V00001", name: "COMPANY VEHICLE", vendorType: "OWN Company vehicle", isActive: true },
      { vendorCode: "V00002", name: "METRO HAULAGE PARTNERS", vendorType: "Attached Fleet", gstNo: "27AAACM2233B1Z1", pan: "AAACM2233B", isActive: true },
      { vendorCode: "V00006", name: "S.P LOGISTICS", vendorType: "Market Vendor", gstNo: "27AAACS6677K1Z2", pan: "AAACS6677K", isActive: true },
      { vendorCode: "V00009", name: "GATEWAY FLEET CO", vendorType: "Attached Fleet", gstNo: "27AAACG9988D1Z5", pan: "AAACG9988D", isActive: true }
    ])
  );

  summary.push(
    await upsertMany(db, "vehicles", "vehicleNumber", [
      { vehicleNumber: "MH04AB1234", vehicleType: "32 FT SXL", ownerType: "COMPANY", capacityTons: 9, driverName: "Ramesh Patil", driverPhone: "9820012345", isActive: true },
      { vehicleNumber: "MH12CD5678", vehicleType: "20 FT CONTAINER", ownerType: "ATTACHED", capacityTons: 7, driverName: "Suresh Jadhav", driverPhone: "9820056789", isActive: true },
      { vehicleNumber: "MH46BU8250", vehicleType: "32 FT MXL", ownerType: "COMPANY", capacityTons: 15, driverName: "Sanjay Yadav", driverPhone: "9819201122", isActive: true },
      { vehicleNumber: "MH46CU4138", vehicleType: "32 FT SXL", ownerType: "MARKET", capacityTons: 9, driverName: "Mahesh More", driverPhone: "9833004455", isActive: true },
      { vehicleNumber: "MH12AB4501", vehicleType: "22 FEET CONTAINER", ownerType: "ATTACHED", capacityTons: 8, driverName: "Rajesh Kumar", driverPhone: "9820113344", isActive: true }
    ])
  );

  summary.push(
    await upsertMany(db, "routes", "code", [
      { code: "BOM-HYD", origin: "MUMBAI CITY", destination: "HYDERABAD", distanceKm: 675, transitHours: 24, isActive: true },
      { code: "BOM-DEL", origin: "BHIWANDI", destination: "DELHI", distanceKm: 1410, transitHours: 48, isActive: true },
      { code: "PUN-BLR", origin: "PUNE", destination: "BANGALORE", distanceKm: 840, transitHours: 28, isActive: true },
      { code: "BOM-AMD", origin: "MUMBAI", destination: "AHMEDABAD", distanceKm: 530, transitHours: 14, isActive: true },
      { code: "BOM-CHN", origin: "BHIWANDI", destination: "CHENNAI", distanceKm: 1330, transitHours: 42, isActive: true }
    ])
  );

  summary.push(
    await upsertMany(db, "ftltypes", "ftlType", [
      { srNo: 1, ftlType: "32 FT CONTAINER VEHICLE", maxWeight: 32000, approxMileage: 4, isActive: true },
      { srNo: 2, ftlType: "32 FT SXL", maxWeight: 9000, approxMileage: 5, isActive: true },
      { srNo: 3, ftlType: "32FT MXL", maxWeight: 15000, approxMileage: 4, isActive: true },
      { srNo: 4, ftlType: "20 MT CONTAINER", maxWeight: 20000, approxMileage: 3.5, isActive: true },
      { srNo: 5, ftlType: "22 FEET CONTAINER", maxWeight: 7000, approxMileage: 5.5, isActive: true }
    ])
  );

  summary.push(
    await upsertMany(db, "employees", "employeeCode", [
      { employeeCode: "AL002", employeePref: "Ms", employeeName: "ANISHA OZARKAR", empStatus: "ACTIVE", designation: "ACCOUNT", isActive: true, currentLocationCode: "ALC1" },
      { employeeCode: "ADMIN01", employeePref: "Mr", employeeName: "SYSTEM ADMINISTRATOR", empStatus: "ACTIVE", designation: "ADMIN", isActive: true, currentLocationCode: "ALC1" },
      { employeeCode: "MGR01", employeePref: "Mr", employeeName: "BRANCH MANAGER", empStatus: "ACTIVE", designation: "MANAGER", isActive: true, currentLocationCode: "ALC1" }
    ])
  );

  // 16. Reference Ops & Billing docs (formerly runtime-seeded in engines)
  summary.push(
    await upsertMany(db, "consignments", "docketNo", [
      {
        docketNo: "ALC12660615",
        bookingDate: new Date("2026-11-01"),
        bookingType: "SYSTEM",
        bookingBranch: "ALC1",
        billingParty: "EXPEDITORS INTERNATIONAL (INDIA) PRIVATE LIMITED",
        billToPartyCode: "P000002",
        paymentBasis: "TBB",
        serviceType: "FTL",
        mode: "Road",
        fromLocation: "BHIWANDI",
        toLocation: "HYDERABAD",
        nextLocation: "ALC1",
        route: "BHIWANDI-HYDERABAD",
        vehicleNo: "MH46BM1234",
        consignor: { name: "METRO LOGISTICS PARTNERS", city: "BHIWANDI" },
        consignee: { name: "GATEWAY DISTRIBUTION CO", city: "HYDERABAD" },
        packageDetails: { packageType: "BOX", productDescription: "General cargo", packagesCount: 12, actualWeight: 2400, chargedWeight: 2400 },
        financials: { freightAmount: 100000, loadingCharge: 0, subTotal: 100000, gstRate: 18, gstAmount: 18000, grandTotal: 118000 },
        podUrl: "https://res.cloudinary.com/rpdxkihi/raw/upload/v1/pod_sample_alc12660615.txt",
        status: "BILLED"
      },
      {
        docketNo: "ALC12660616",
        bookingDate: new Date("2026-11-01"),
        bookingType: "SYSTEM",
        bookingBranch: "ALC1",
        billingParty: "NORTHBOUND FREIGHT PVT LTD",
        billToPartyCode: "CUS1001",
        paymentBasis: "TBB",
        serviceType: "FTL",
        mode: "Road",
        fromLocation: "BHIWANDI",
        toLocation: "CHENNAI",
        nextLocation: "ALC2",
        route: "BHIWANDI-CHENNAI",
        vehicleNo: "MH12AB4501",
        consignor: { name: "NORTHBOUND FREIGHT PVT LTD", city: "BHIWANDI" },
        consignee: { name: "NORTHBOUND FREIGHT PVT LTD", city: "CHENNAI" },
        packageDetails: { packageType: "BOX", productDescription: "Industrial goods", packagesCount: 2, actualWeight: 12500, chargedWeight: 12500 },
        financials: { freightAmount: 42000, loadingCharge: 500, subTotal: 42500, gstRate: 12, gstAmount: 5100, grandTotal: 47600 },
        status: "BOOKED"
      },
      {
        docketNo: "ALC12660617",
        bookingDate: new Date("2026-11-02"),
        bookingType: "SYSTEM",
        bookingBranch: "ALC3",
        billingParty: "COASTAL CARGO SOLUTIONS",
        billToPartyCode: "CUS1003",
        paymentBasis: "PAID",
        serviceType: "FTL",
        mode: "Road",
        fromLocation: "PUNE",
        toLocation: "NAGPUR",
        nextLocation: "ALC3",
        route: "PUNE-NAGPUR",
        vehicleNo: "MH46BU8250",
        consignor: { name: "COASTAL CARGO SOLUTIONS", city: "PUNE" },
        consignee: { name: "METRO LOGISTICS PARTNERS", city: "NAGPUR" },
        packageDetails: { packageType: "BOX", productDescription: "Retail cargo", packagesCount: 2, actualWeight: 6000, chargedWeight: 6000 },
        financials: { freightAmount: 18500, loadingCharge: 0, subTotal: 18500, gstRate: 12, gstAmount: 2220, grandTotal: 20720 },
        status: "IN_TRANSIT"
      },
      {
        docketNo: "ALC12660621",
        bookingDate: new Date("2026-11-03"),
        bookingType: "SYSTEM",
        bookingBranch: "ALC1",
        billingParty: "NORTHBOUND FREIGHT PVT LTD",
        billToPartyCode: "CUS1001",
        paymentBasis: "TO_PAY",
        serviceType: "FTL",
        mode: "Road",
        fromLocation: "MUMBAI",
        toLocation: "BHIWANDI",
        nextLocation: "ALC1",
        route: "MUMBAI-BHIWANDI",
        vehicleNo: "MH04AB1234",
        consignor: { name: "NORTHBOUND FREIGHT PVT LTD", city: "MUMBAI" },
        consignee: { name: "NORTHBOUND FREIGHT PVT LTD", city: "BHIWANDI" },
        packageDetails: { packageType: "BOX", productDescription: "Local transfer", packagesCount: 1, actualWeight: 500, chargedWeight: 500 },
        financials: { freightAmount: 4500, loadingCharge: 0, subTotal: 4500, gstRate: 12, gstAmount: 540, grandTotal: 5040 },
        status: "BOOKED"
      }
    ])
  );

  summary.push(
    await upsertMany(db, "tripsheets", "tripSheetNo", [
      { tripSheetNo: "TS12600601", sheetKind: "TRIP", tripDate: new Date("2026-11-01"), customerName: "NORTHBOUND FREIGHT PVT LTD", vendorCode: "V00001", vendorName: "COMPANY VEHICLE", vehicleNo: "MH04JK3315", pickupLocation: "BHIWANDI", deliveryLocation: "HYDERABAD", route: "BHIWANDI-HYDERABAD", freight: 15000, advanceAmt: 0, balanceAmt: 15000, location: "ALC1", status: "PREPARED", dockets: [{ docketNo: "ALC12660615", consignorName: "NORTHBOUND FREIGHT PVT LTD" }] },
      { tripSheetNo: "TS12600602", sheetKind: "TRIP", tripDate: new Date("2026-11-02"), customerName: "METRO LOGISTICS PARTNERS", vendorCode: "V00002", vendorName: "METRO HAULAGE PARTNERS", vehicleNo: "MH46BU8201", pickupLocation: "MUMBAI", deliveryLocation: "NHAVASHEVA", route: "MUMBAI-NHAVASHEVA", freight: 4000, advanceAmt: 4000, balanceAmt: 0, location: "ALC1", status: "IN_TRANSIT", dockets: [{ docketNo: "ALC12660616", consignorName: "METRO LOGISTICS PARTNERS" }] },
      { tripSheetNo: "TS12600603", sheetKind: "TRIP", tripDate: new Date("2026-11-03"), customerName: "COASTAL CARGO SOLUTIONS", vendorCode: "V00006", vendorName: "S.P LOGISTICS", vehicleNo: "MH12AB4501", pickupLocation: "BHIWANDI", deliveryLocation: "CHENNAI", route: "BHIWANDI-CHENNAI", freight: 12000, advanceAmt: 3000, balanceAmt: 9000, location: "ALC1", status: "PREPARED", dockets: [{ docketNo: "ALC12660617", consignorName: "COASTAL CARGO SOLUTIONS" }] },
      { tripSheetNo: "DSALC12600573", sheetKind: "DELIVERY_PDC", tripDate: new Date("2026-11-04"), manualPdcNo: "", customerName: "GATEWAY FLEET CO", vendorCode: "V00009", vendorName: "GATEWAY FLEET CO", vehicleNo: "MH46BU8250", pickupLocation: "BHIWANDI", deliveryLocation: "HYDERABAD", route: "BHIWANDI-HYDERABAD", freight: 45000, advanceAmt: 15000, balanceAmt: 30000, pdcAmount: 45000, advancePayableBranch: "ALC2", location: "ALC1", status: "PREPARED", dockets: [{ docketNo: "ALC12660615" }] },
      { tripSheetNo: "DSALC12600532", sheetKind: "DELIVERY_PDC", tripDate: new Date("2026-11-04"), manualPdcNo: "ALC12660575", customerName: "GATEWAY FLEET CO", vendorCode: "V00009", vendorName: "GATEWAY FLEET CO", vehicleNo: "MH12CD5678", pickupLocation: "BHIWANDI", deliveryLocation: "CHENNAI", route: "BHIWANDI-CHENNAI", freight: 62000, advanceAmt: 20000, balanceAmt: 42000, pdcAmount: 62000, advancePayableBranch: "ALC1", location: "ALC1", status: "PREPARED", dockets: [{ docketNo: "ALC12660616" }] },
      { tripSheetNo: "PSALC12600410", sheetKind: "PICKUP_PDC", tripDate: new Date("2026-11-05"), manualPdcNo: "ALC12660410", customerName: "S.P LOGISTICS", vendorCode: "V00006", vendorName: "S.P LOGISTICS", vehicleNo: "MH04AB1234", pickupLocation: "SURAT", deliveryLocation: "BHIWANDI", route: "SURAT-BHIWANDI", freight: 38000, advanceAmt: 10000, balanceAmt: 28000, pdcAmount: 38000, advancePayableBranch: "ALC1", location: "ALC1", status: "PREPARED", dockets: [{ docketNo: "ALC12660621" }] },
      { tripSheetNo: "THCALC12600110", sheetKind: "THC", tripDate: new Date("2026-11-05"), manualTripSheetNo: "", customerName: "COMPANY VEHICLE", vendorCode: "V00001", vendorName: "COMPANY VEHICLE", vehicleNo: "MH12AB4501", pickupLocation: "BHIWANDI", deliveryLocation: "HYDERABAD", route: "BHIWANDI-HYDERABAD", freight: 28000, advanceAmt: 0, balanceAmt: 28000, location: "ALC1", status: "IN_TRANSIT", dockets: [{ docketNo: "ALC12660615" }] }
    ])
  );

  summary.push(
    await upsertMany(db, "customerbills", "billNumber", [
      {
        billNumber: "BLALC12600384",
        billDate: new Date("2026-08-29"),
        customerCode: "P000002",
        customerName: "EXPEDITORS INTERNATIONAL (INDIA) PRIVATE LIMITED",
        customerGstin: "27AAACE1795K2ZC",
        partyAddress: "501 TECHNIPLEX - I OFF. VEER SAVARKAR FLYOVER S.V ROAD GOREGOAN (WEST) MUMBAI, MAHARASHTRA-400062",
        city: "MUMBAI",
        sacCode: "996511",
        gstPercent: 18,
        billingBranch: "ALC1",
        collectionBranch: "ALC1",
        billType: "Freight Bill",
        billFormat: "E-Invoice Bill Formate",
        remark: "OK",
        consignments: ["ALC12600403"],
        lineItems: [{ docketNo: "ALC12600403", bookingDate: "19 Aug 2026", from: "BHIWANDI", to: "RANCHI+PATNA+GUWAHATI", vehicleNo: "MH46DC5186", freight: 176800, totalPkgs: 1, totalWt: 9000, actualWt: 9000, chargedWt: 9000, rateType: "Fixed", consignorName: "EXPEDITORS INTERNATIONAL (INDIA) PRIVATE LIMITED", consigneeName: "EXPEDITORS INTERNATIONAL (INDIA) PRIVATE LIMITED", particulars: "AS PER INVOICE" }],
        totalFreight: 176800,
        taxAmount: 31824,
        cgst: 15912,
        sgst: 15912,
        igst: 0,
        grandTotal: 208624,
        preparedBy: "ANISHA OZARKAR",
        irnDetails: { irn: "f5a1f54e5619775c18070ca94f86f9c255ebacebb9f010798e2dc28b93a9cc0d", ackNo: "122654425528886", ackDate: new Date("2026-09-02"), status: "ACT", isSimulated: true },
        status: "GENERATED"
      }
    ])
  );

  // 17. Fleet BPCL, Company Voucher Payments, Finance Cheques, Bank Statements, Online Payments, Finance Vouchers
  summary.push(
    await upsertMany(db, "bpclsaletransactions", "transactionId", [
      { vehicleNo: "MH46BU8250", cardNumber: "7081620412344912", roName: "BPCL COCO VASHI", roLocation: "NAVI MUMBAI", roContactNo: "02227651234", transactionId: "BPCL-TXN-260001", transactionDate: new Date("2026-10-12T09:30:00Z"), transactionStatus: "SUCCESS", productName: "HSD / DIESEL", productQty: 120, rate: 89.45, transactionAmount: 10734, cmsOpeningBal: 50000, cmsClosingBal: 39266, walletBalance: 39266, tripSheetNo: "TS-2026-0042", tripSheetDate: new Date("2026-10-12"), voucherNo: "FV-260012", voucherDate: new Date("2026-10-13") },
      { vehicleNo: "MH46BU8250", cardNumber: "7081620412344912", roName: "BPCL GHOTI", roLocation: "IGATPURI HIGHWAY", roContactNo: "02553221456", transactionId: "BPCL-TXN-260002", transactionDate: new Date("2026-10-28T18:15:00Z"), transactionStatus: "SUCCESS", productName: "HSD / DIESEL", productQty: 150, rate: 89.2, transactionAmount: 13380, cmsOpeningBal: 39266, cmsClosingBal: 25886, walletBalance: 25886, tripSheetNo: "TS-2026-0048", tripSheetDate: new Date("2026-10-28"), voucherNo: "FV-260045", voucherDate: new Date("2026-10-29") },
      { vehicleNo: "MH04JK3515", cardNumber: "7081620499885021", roName: "BPCL AGRA BYPASS", roLocation: "AGRA EXPRESSWAY", roContactNo: "05622441122", transactionId: "BPCL-TXN-260003", transactionDate: new Date("2026-11-02T13:45:00Z"), transactionStatus: "SUCCESS", productName: "HSD / DIESEL", productQty: 95, rate: 88.9, transactionAmount: 8445.5, cmsOpeningBal: 30000, cmsClosingBal: 21554.5, walletBalance: 21554.5, tripSheetNo: "TS-2026-0051", tripSheetDate: new Date("2026-11-02"), voucherNo: "FV-260061", voucherDate: new Date("2026-11-03") },
      { vehicleNo: "MH04AB1234", cardNumber: "7081620477113344", roName: "BPCL KAMOTHE", roLocation: "NAVI MUMBAI", roContactNo: "02227441100", transactionId: "BPCL-TXN-260004", transactionDate: new Date("2026-11-05T08:20:00Z"), transactionStatus: "SUCCESS", productName: "HSD / DIESEL", productQty: 110, rate: 89.1, transactionAmount: 9801, cmsOpeningBal: 45000, cmsClosingBal: 35199, walletBalance: 35199, tripSheetNo: "TS-2026-0055", tripSheetDate: new Date("2026-11-05"), voucherNo: "" }
    ])
  );

  summary.push(
    await upsertMany(db, "companyvoucherpayments", "voucherNo", [
      {
        voucherNo: "VP-ALC1-9001",
        accountType: "Vendor Expense",
        voucherDate: new Date("2026-12-08"),
        expenseType: "Tyre & Spares",
        gstNo: "27AAACM2233B1Z1",
        documentNo: "INV/26-27/041",
        vendor: "METRO HAULAGE PARTNERS",
        panNo: "AAACM2233B",
        paidTo: "METRO HAULAGE PARTNERS",
        amount: 25000,
        taxableAmount: 25000,
        igst: 0,
        cgst: 2250,
        sgst: 2250,
        tdsType: "194C - 2%",
        tdsRate: 2,
        tdsAmount: 500,
        totalAmount: 29500,
        netPayable: 29000,
        modeOfTransaction: "NEFT",
        cashBankAccount: "HDFC - HDFC Bank Operating A/c",
        remark: "Fleet maintenance spares bill",
        status: "PAID",
        preparedBy: "ANISHA OZARKAR"
      },
      {
        voucherNo: "VP-ALC1-9002",
        accountType: "Vendor Expense",
        voucherDate: new Date("2026-12-10"),
        expenseType: "Workshop & Repair",
        gstNo: "27AAACG9988D1Z5",
        documentNo: "INV/26-27/059",
        vendor: "GATEWAY FLEET CO",
        panNo: "AAACG9988D",
        paidTo: "GATEWAY FLEET CO",
        amount: 14000,
        taxableAmount: 14000,
        igst: 2520,
        cgst: 0,
        sgst: 0,
        tdsType: "194C - 2%",
        tdsRate: 2,
        tdsAmount: 280,
        totalAmount: 16520,
        netPayable: 16240,
        modeOfTransaction: "RTGS",
        cashBankAccount: "INDUSIND BANK ATEKA",
        remark: "Annual brake & axle servicing",
        status: "SUBMITTED",
        preparedBy: "ANISHA OZARKAR"
      },
      {
        voucherNo: "VP-ALC2-9003",
        accountType: "Office Overheads",
        voucherDate: new Date("2026-12-11"),
        expenseType: "Hub Utilities",
        documentNo: "UTIL-26011",
        vendor: "S.P LOGISTICS",
        paidTo: "S.P LOGISTICS",
        amount: 8500,
        taxableAmount: 8500,
        igst: 0,
        cgst: 0,
        sgst: 0,
        tdsType: "",
        tdsRate: 0,
        tdsAmount: 0,
        totalAmount: 8500,
        netPayable: 8500,
        modeOfTransaction: "CASH",
        cashBankAccount: "CASH - Cash on Hand",
        remark: "Bhiwandi hub loading crew & yard charges",
        status: "SUBMITTED",
        preparedBy: "ANISHA OZARKAR"
      }
    ])
  );

  summary.push(
    await upsertMany(db, "financecheques", "chequeNo", [
      { chequeNo: "CHQ26120000", chequeDate: new Date("2026-11-14"), amount: 8500, bankName: "HDFC Bank", customerCode: "CUS0001", customerName: "NORTHBOUND FREIGHT PVT LTD", receivedFrom: "CUS0001 - NORTHBOUND FREIGHT PVT LTD", entryLocation: "ALC1", narration: "On-account freight cheque", status: "Pending" },
      { chequeNo: "CHQ26120001", chequeDate: new Date("2026-11-15"), amount: 14250, bankName: "ICICI Bank", customerCode: "CUS0002", customerName: "COASTAL CARGO SOLUTIONS", receivedFrom: "CUS0002 - COASTAL CARGO SOLUTIONS", entryLocation: "ALC1", narration: "Against bill settlement", status: "Deposited" },
      { chequeNo: "CHQ26120002", chequeDate: new Date("2026-11-16"), amount: 22500, bankName: "SBI", customerCode: "CUST-001", customerName: "TATA MOTORS LTD", receivedFrom: "CUST-001 - TATA MOTORS LTD", entryLocation: "ALC2", narration: "Collection cheque Bhiwandi", status: "Pending" }
    ])
  );

  summary.push(
    await upsertMany(db, "bankstatementlines", "lineId", [
      { lineId: "BS-SEED-1", channel: "MANUAL", bank: "INDUSIND BANK", accountNo: "201002938471", txnDate: new Date("2026-11-07"), valueDate: new Date("2026-11-07"), narration: "NEFT IN - FREIGHT COLLECTION NORTH ZONE", chqRefNo: "INDB2611040001", debit: 0, credit: 185000, balance: 1420500, voucherNo: "BRV/ALC1/26100", docNo: "DOC26000", status: "Posted" },
      { lineId: "BS-SEED-2", channel: "MANUAL", bank: "INDUSIND BANK", accountNo: "201002938471", txnDate: new Date("2026-11-08"), valueDate: new Date("2026-11-08"), narration: "NEFT OUT - METRO HAULAGE PARTNERS", chqRefNo: "INDB2611050012", debit: 48500, credit: 0, balance: 1372000, voucherNo: "BPV/ALC1/26101", docNo: "DOC26001", status: "Posted" },
      { lineId: "BS-SEED-3", channel: "MANUAL", bank: "INDUSIND BANK", accountNo: "201002938471", txnDate: new Date("2026-11-09"), valueDate: new Date("2026-11-09"), narration: "NEFT IN - CUSTOMER COLLECTION", chqRefNo: "INDB2611110009", debit: 0, credit: 42000, balance: 1414000, voucherNo: "BRV/ALC1/26102", docNo: "DOC26002", status: "Posted" }
    ])
  );

  summary.push(
    await upsertMany(db, "onlinepayments", "paymentId", [
      { paymentId: "H2H-1001", voucherNo: "BPV/ALC1/26001", voucherDate: new Date("2026-11-14"), documentNo: "THC88421", paymentType: "F-Pay", projectName: "F-Pay settlement", paidTo: "METRO HAULAGE PARTNERS", vendorCode: "V00002", vendorName: "METRO HAULAGE PARTNERS", amount: 48500, expense: 48500, bankName: "INDUSIND BANK", acNoIfsc: "201002938471 - INDB0000001", paymentMode: "NEFT", utrRef: "", status: "Pending", entryBy: "AL002", narration: "Being F-Pay against THC88421", batchFileName: "ateka_6_261114_001", ageingDays: 1 },
      { paymentId: "H2H-1002", voucherNo: "BPV/ALC1/26002", voucherDate: new Date("2026-11-13"), documentNo: "ADV3108", paymentType: "A-Pay", projectName: "A-Pay settlement", paidTo: "S.P LOGISTICS", vendorCode: "V00006", vendorName: "S.P LOGISTICS", amount: 12000, expense: 12000, bankName: "INDUSIND BANK", acNoIfsc: "201002938471 - INDB0000001", paymentMode: "IMPS", utrRef: "INDB261113001", status: "Approved", entryBy: "AL002", narration: "Being A-Pay against ADV3108", batchFileName: "", ageingDays: 2 },
      { paymentId: "H2H-1003", voucherNo: "BPV/ALC1/26003", voucherDate: new Date("2026-11-12"), documentNo: "BILL99210", paymentType: "B-Pay", projectName: "B-Pay settlement", paidTo: "GATEWAY FLEET CO", vendorCode: "V00009", vendorName: "GATEWAY FLEET CO", amount: 156750.5, expense: 156750.5, bankName: "INDUSIND BANK", acNoIfsc: "201002938471 - INDB0000001", paymentMode: "RTGS", utrRef: "INDB261112002", status: "Success", entryBy: "AL002", narration: "Being B-Pay against BILL99210", batchFileName: "", ageingDays: 3 }
    ])
  );

  summary.push(
    await upsertMany(db, "financevouchers", "voucherNumber", [
      { voucherNumber: "DVALC126082000", voucherKind: "DEBIT", voucherType: "Direct Expense", voucherDate: new Date("2026-12-01"), branch: "ALC1", party: "METRO HAULAGE PARTNERS", payTo: "METRO HAULAGE PARTNERS", amount: 12450, taxableAmount: 12450, netPayable: 12450, documentNo: "DOC26091000", narration: "BEING DEBIT ENTRY FOR METRO HAULAGE PARTNERS", status: "Active", preparedBy: "AL002", entryBy: "AL002", modeOfTransaction: "Cash", cashBankAccount: "CASH - Cash on Hand" },
      { voucherNumber: "CRALC126082001", voucherKind: "CREDIT", voucherType: "Direct Receipt", voucherDate: new Date("2026-12-02"), branch: "ALC1", party: "TATA MOTORS LTD", payTo: "TATA MOTORS LTD", amount: 18500, taxableAmount: 18500, netPayable: 18500, documentNo: "DOC26091001", narration: "BEING CREDIT RECEIPT FROM TATA MOTORS LTD", status: "Active", preparedBy: "AL002", entryBy: "AL002", modeOfTransaction: "NEFT", cashBankAccount: "HDFC - HDFC Bank Operating A/c" },
      { voucherNumber: "JVALC126082002", voucherKind: "JOURNAL", voucherType: "Adjustment Journal", voucherDate: new Date("2026-12-03"), branch: "ALC1", party: "RELIANCE INDUSTRIES LTD", payTo: "RELIANCE INDUSTRIES LTD", amount: 4200, taxableAmount: 4200, netPayable: 4200, documentNo: "DOC26091002", narration: "BEING JOURNAL ADJUSTMENT ENTRY", status: "Active", preparedBy: "AL002", entryBy: "AL002" },
      { voucherNumber: "CNALC126082003", voucherKind: "CONTRA", voucherType: "Bank Transfer", voucherDate: new Date("2026-12-04"), branch: "ALC1", party: "HDFC BANK", payTo: "CASH ON HAND", amount: 25000, taxableAmount: 25000, netPayable: 25000, documentNo: "DOC26091003", narration: "BEING CASH WITHDRAWAL FOR HUB OPERATIONS", status: "Active", preparedBy: "AL002", entryBy: "AL002", modeOfTransaction: "Cash", cashBankAccount: "HDFC - HDFC Bank Operating A/c" },
      { voucherNumber: "VIALC126082004", voucherKind: "VENDOR_INVOICE", voucherType: "VENDOR_INVOICE", voucherDate: new Date("2026-12-05"), branch: "ALC1", party: "GATEWAY FLEET CO", payTo: "GATEWAY FLEET CO", amount: 34500, taxableAmount: 34500, netPayable: 34500, documentNo: "DOC26091004", invoiceNo: "INV/ALC1/2607004", narration: "BEING VENDOR INVOICE FOR GATEWAY FLEET CO", status: "Active", preparedBy: "AL002", entryBy: "AL002" },
      { voucherNumber: "VPALC126082005", voucherKind: "VENDOR_PAYMENT", voucherType: "VENDOR_PAYMENT", voucherDate: new Date("2026-12-06"), branch: "ALC1", party: "S.P LOGISTICS", payTo: "S.P LOGISTICS", amount: 19800, taxableAmount: 19800, netPayable: 19800, documentNo: "DOC26091005", invoiceNo: "INV/ALC1/2607005", narration: "BEING VENDOR PAYMENT FOR S.P LOGISTICS", status: "Active", preparedBy: "AL002", entryBy: "AL002", modeOfTransaction: "NEFT", cashBankAccount: "HDFC - HDFC Bank Operating A/c" }
    ])
  );

  console.log("\n=== IDEMPOTENT SEED SUMMARY ===");
  console.table(summary);
  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seeding error:", err);
  process.exit(1);
});
