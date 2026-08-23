 const admitForms = [
{
  purpose: "fm.seizureLog",
  docDesc: "Seizure Log Sheet (SF-31)",
  templateId: "100000116",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.ventilatorFlowSheet",
  docDesc: "Ventilator Flow Sheet (SF-28)",
  templateId: "100000119",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.suctionLogSheet",
  docDesc: "Suction Log Sheet (SF-32)",
  templateId: "100000121",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.std.celf-4",
  docDesc: "CELF - 4 (Ages 9 - 21) Clinical Evaluation of Language Fundamentals",
  templateId: "100000262",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.o2checklist",
  docDesc: "O2 CheckList",
  templateId: "100000385",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.aidesupervisory",
  docDesc: "Aide Supervisory Form",
  templateId: "100000400",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.vitalsrange",
  docDesc: "Vitals Normal Range",
  templateId: "100000406",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.lateaddendum",
  docDesc: "Late Entry Addendum",
  templateId: "100000407",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.medicationerror",
  docDesc: "Medication Error",
  templateId: "100000409",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.pain",
  docDesc: "Pain Assessment Logs",
  templateId: "100000422",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.volunteerassignment",
  docDesc: "Volunteer Assignment",
  templateId: "100000428",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.adl",
  docDesc: "ADL Scale",
  templateId: "100000431",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.homemakersupervisoryvisitform",
  docDesc: "Attendant/Homemaker Supervisory Visit form (SF-311)",
  templateId: "100000435",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.fallRiskAssessment2",
  docDesc: "Fall Risk Assessment",
  templateId: "100000436",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.recertificationattestation",
  docDesc: "Recertification Attestation (SF-143)",
  templateId: "100000437",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.dischargesummary",
  docDesc: "Discharge Summary",
  templateId: "100000439",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.ventilatorFlowSheet2",
  docDesc: "Ventilator Flow Sheet (SF-28)",
  templateId: "100000467",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.eligibilityform",
  docDesc: "Eligibility Form",
  templateId: "100000468",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.AideDailyTasks",
  docDesc: "Aide Daily Tasks",
  templateId: "100000541",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.lvnSupervisory",
  docDesc: "LVN Supervisory Form",
  templateId: "100000602",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.revocationform",
  docDesc: "Revocation Form",
  templateId: "100000603",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.berevementform",
  docDesc: "Bereavement Assessment",
  templateId: "100000604",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.firstIDTChange",
  docDesc: "First IDT Change",
  templateId: "100000619",
  instancemode: "NumberInt(1)"
},
{
  purpose: "ipu.headToToeAssessment",
  docDesc: "Head To Toe Assessment",
  templateId: "100000629",
  instancemode: "NumberInt(1)"
},
{
  purpose: "ipu.nursingflowsheetnotes",
  docDesc: "IPU Flowsheet",
  templateId: "100000632",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.authorizereleaseHealth",
  docDesc: "Authorization for Release of Health Information (SF-7901)",
  templateId: "100000681",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.oxygenchecklist",
  docDesc: "Oxygen Safety Checklist (SF-75)",
  templateId: "100000683",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.eligibilityform",
  docDesc: "Eligibility Form",
  templateId: "100000721",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.pain",
  docDesc: "Pain Assessment Logs",
  templateId: "100000782",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.vulnerabilityassement",
  docDesc: "Vulnerability Assessment - Minor Non-Patient",
  templateId: "100000822",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.principalCareManagement",
  docDesc: "Principal Care Management Eligibility/ Admission Form",
  templateId: "100000834",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.principalIllnessNavigationEligibilty",
  docDesc: "Principal Illness Navigation Eligibility/ Admission Form ",
  templateId: "100000835",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.woundassessment",
  docDesc: "Wound Assessment Form (SF-9)",
  templateId: "100000025",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.addendum",
  docDesc: "Addendum",
  templateId: "100000367",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.photographConsent",
  docDesc: "Photograph Consent",
  templateId: "100000368",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.militaryhistory",
  docDesc: "Military History CheckList",
  templateId: "100000376",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.medicalrecordsconsent",
  docDesc: "Consent to Release Medical Records",
  templateId: "100000378",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.electionstatement",
  docDesc: "Election Statement",
  templateId: "100000419",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.electionnoe",
  docDesc: "Election Statement",
  templateId: "100000597",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.msp3",
  docDesc: "Medicare Secondary Payer",
  templateId: "100000598",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.berevementform",
  docDesc: "Bereavement Assessment",
  templateId: "100000599",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.volunteerassignement",
  docDesc: "Volunteer Assignment Task",
  templateId: "100000631",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.abn",
  docDesc: "Electronic ABN Form",
  templateId: "100000640",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.copdocument",
  docDesc: "COP Document",
  templateId: "100000645",
  instancemode: "NumberInt(1)"
},
{
  purpose: "ipu.aideTaskAssesment",
  docDesc: "IPU Aide Task Assignment",
  templateId: "100000677",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.militaryhistory",
  docDesc: "Military History CheckList",
  templateId: "100000710",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.electionnoe",
  docDesc: "Election Statement",
  templateId: "100000715",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.photographConsent",
  docDesc: "Photograph Consent",
  templateId: "100000722",
  instancemode: "NumberInt(1)"
},
{
  purpose: "fm.msp3",
  docDesc: "Medicare Secondary Payer",
  templateId: "100000727",
  instancemode: "NumberInt(1)"
},
{
  purpose: "hhmc.socoasisai",
  docDesc: "SN SOC OASIS Visit Recording",
  templateId: "100000838",
  instancemode: "NumberInt(1)"
},
{
  purpose: "sf.admit.discharge",
  docDesc: "Formless Discharge",
  templateId: "100000816",
  instancemode: "NumberInt(1)"
}
]

module.exports = { admitForms };