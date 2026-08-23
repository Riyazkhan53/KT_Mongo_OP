const rules = {
      "com#Timesheet#rule1": {
        "eval": [
          "AND",
          "out.com#Timesheet#rule1A",
          "out.com#Timesheet#rule1B"
        ],
        "action": {
          "print": {
            "message": "Check in time must be performed",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Timesheet#rule2": {
        "eval": [
          "AND",
          "out.com#Timesheet#rule2A",
          "out.com#Timesheet#rule2B"
        ],
        "action": {
          "print": {
            "message": "Check out time must be performed",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#CaregiverDigitalSign#rule1_A": {
        "eval": [
          "EQ",
          "_.clcmn_CaregiverDigitalSign_1_0.isCareGiverSign",
          ""
        ]
      },
      "com#CaregiverDigitalSign#rule1_B": {
        "eval": [
          "EQ",
          "_.clcmn_CaregiverDigitalSign_1_0.isCareGiverSign",
          "false"
        ]
      },
      "com#CaregiverDigitalSign#rule1": {
        "eval": [
          "OR",
          "out.com#CaregiverDigitalSign#rule1_A",
          "out.com#CaregiverDigitalSign#rule1_B"
        ],
        "action": {
          "print": {
            "message": "Caregiver signature cannot be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientSign#rule1": {
        "eval": [
          "EQ",
          "_.clcmn_PatientSign_2_0.signData",
          ""
        ],
        "action": {
          "print": {
            "message": "Patient signature cannot be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M0090#rule1": {
        "eval": [
          "DEQ",
          "_.clhhmed_M0090_1_0.m0090",
          ""
        ],
        "action": {
          "print": {
            "message": "M0090 - Date of Assessment Completion should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1306#rule2": {
        "eval": [
          "EQ",
          "_.clhhmed_M1306_2_0.m1306",
          ""
        ],
        "action": {
          "print": {
            "message": "M1306 - Should Not be Blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1330#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1330_1_0.m1330",
          ""
        ],
        "action": {
          "print": {
            "message": "M1330 -  Stasis Ulcer details should be documented.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1340#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1340_1_0.m1340",
          ""
        ],
        "action": {
          "print": {
            "message": "M1340 -  Surgical Wound details should be documented.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1334#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_M1334_1_0.m1334",
          ""
        ]
      },
      "com#M1330#rule2A": {
        "eval": [
          "EQ",
          "_.clhhmed_M1330_1_0.m1330",
          "1"
        ]
      },
      "com#M1330#rule2B": {
        "eval": [
          "EQ",
          "_.clhhmed_M1330_1_0.m1330",
          "2"
        ]
      },
      "com#M1330#rule2C": {
        "eval": [
          "OR",
          "out.com#M1330#rule2A",
          "out.com#M1330#rule2B"
        ]
      },
      "com#M1334#rule1": {
        "eval": [
          "AND",
          "out.com#M1330#rule2C",
          "out.com#M1334#rule1A"
        ],
        "action": {
          "print": {
            "message": "M1334 -If M1330 = 01 or 02, then M1334 should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1340#rule3A": {
        "eval": [
          "EQ",
          "_.clhhmed_M1340_1_0.m1340",
          "1"
        ]
      },
      "com#M1342#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_M1342_1_0.m1342",
          ""
        ]
      },
      "com#M1342#rule1": {
        "eval": [
          "AND",
          "out.com#M1342#rule1A",
          "out.com#M1340#rule3A"
        ],
        "action": {
          "print": {
            "message": "M1342 -  If M1340 = 01, Then M1342 Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1400#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1400_1_0.m1400",
          ""
        ],
        "action": {
          "print": {
            "message": "M1400 -  Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1620#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1620_1_0.m1620",
          ""
        ],
        "action": {
          "print": {
            "message": "M1620 - Bowel incontinence frequency is required.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1600#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1600_1_0.m1600",
          ""
        ],
        "action": {
          "print": {
            "message": "M1600 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1700#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1700_1_0.m1700",
          ""
        ],
        "action": {
          "print": {
            "message": "M1700 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1710#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1710_1_0.m1710",
          ""
        ],
        "action": {
          "print": {
            "message": "M1710 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1720#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1720_1_0.m1720",
          ""
        ],
        "action": {
          "print": {
            "message": "M1720 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1740#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_M1740_1_0.m1740",
          ""
        ]
      },
      "com#M1740#rule1B": {
        "eval": [
          "NEQ",
          "_.clhhmed_M1740_1_0.isM1740_Non",
          "true"
        ]
      },
      "com#M1740#rule1": {
        "eval": [
          "AND",
          "out.com#M1740#rule1A",
          "out.com#M1740#rule1B"
        ],
        "action": {
          "print": {
            "message": "M1740 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1745#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1745_1_0.m1745",
          ""
        ],
        "action": {
          "print": {
            "message": "M1745 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1800#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1800_1_0.m1800",
          ""
        ],
        "action": {
          "print": {
            "message": "M1800 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1810#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1810_1_0.m1810",
          ""
        ],
        "action": {
          "print": {
            "message": "M1810 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1820#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1820_1_0.m1820",
          ""
        ],
        "action": {
          "print": {
            "message": "M1820 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1830#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1830_1_0.m1830",
          ""
        ],
        "action": {
          "print": {
            "message": "M1830 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1840#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1840_1_0.m1840",
          ""
        ],
        "action": {
          "print": {
            "message": "M1840 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1845#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1845_1_0.m1845",
          ""
        ],
        "action": {
          "print": {
            "message": "M1845 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1850#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1850_1_0.m1850",
          ""
        ],
        "action": {
          "print": {
            "message": "M1850 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1860#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1860_1_0.m1860",
          ""
        ],
        "action": {
          "print": {
            "message": "M1860 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1870#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1870_1_0.m1870",
          ""
        ],
        "action": {
          "print": {
            "message": "M1870 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M2102#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_M2102_2_0.m2102_a",
          ""
        ]
      },
      "com#M2102#rule1C": {
        "eval": [
          "EQ",
          "_.clhhmed_M2102_2_0.m2102_c",
          ""
        ]
      },
      "com#M2102#rule1D": {
        "eval": [
          "EQ",
          "_.clhhmed_M2102_2_0.m2102_d",
          ""
        ]
      },
      "com#M2102#rule1F": {
        "eval": [
          "EQ",
          "_.clhhmed_M2102_2_0.m2102_f",
          ""
        ]
      },
      "com#M2102#rule1": {
        "eval": [
          "OR",
          "out.com#M2102#rule1A",
          "out.com#M2102#rule1C",
          "out.com#M2102#rule1D",
          "out.com#M2102#rule1F"
        ],
        "action": {
          "print": {
            "message": "M2102 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#A1250#rule1A": {
        "eval": [
          "NEQ",
          "_.clhhmed_A1250_1_0.A1250.A1250_A",
          "true"
        ]
      },
      "com#A1250#rule1B": {
        "eval": [
          "NEQ",
          "_.clhhmed_A1250_1_0.A1250.A1250_B",
          "true"
        ]
      },
      "com#A1250#rule1C": {
        "eval": [
          "NEQ",
          "_.clhhmed_A1250_1_0.A1250.A1250_C",
          "true"
        ]
      },
      "com#A1250#rule1X": {
        "eval": [
          "NEQ",
          "_.clhhmed_A1250_1_0.A1250.A1250_X",
          "true"
        ]
      },
      "com#A1250#rule1Y": {
        "eval": [
          "NEQ",
          "_.clhhmed_A1250_1_0.A1250.A1250_Y",
          "true"
        ]
      },
      "com#A1250#rule1": {
        "eval": [
          "AND",
          "out.com#A1250#rule1A",
          "out.com#A1250#rule1B",
          "out.com#A1250#rule1C",
          "out.com#A1250#rule1X",
          "out.com#A1250#rule1Y"
        ],
        "action": {
          "print": {
            "message": "A1250 - Transportation info cannot be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#C0100#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_C0100_1_0.C0100",
          ""
        ],
        "action": {
          "print": {
            "message": "C0100 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#C0200#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_C0200_1_0.C0200",
          ""
        ]
      },
      "com#C0100#rule1A": {
        "eval": [
          "NEQ",
          "_.clhhmed_C0100_1_0.C0100",
          "0"
        ]
      },
      "com#C0200#rule1": {
        "eval": [
          "AND",
          "out.com#C0200#rule1A",
          "out.com#C0100#rule1A"
        ],
        "action": {
          "print": {
            "message": "C0200 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#C0300#rule1AA": {
        "eval": [
          "EQ",
          "_.clhhmed_C0300_1_0.C0300_A",
          ""
        ]
      },
      "com#C0300#rule1A": {
        "eval": [
          "AND",
          "out.com#C0300#rule1AA",
          "out.com#C0100#rule1A"
        ],
        "action": {
          "print": {
            "message": "C0300A - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#C0300#rule1BB": {
        "eval": [
          "EQ",
          "_.clhhmed_C0300_1_0.C0300_B",
          ""
        ]
      },
      "com#C0300#rule1B": {
        "eval": [
          "AND",
          "out.com#C0300#rule1BB",
          "out.com#C0100#rule1A"
        ],
        "action": {
          "print": {
            "message": "C0300B - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#C0300#rule1CC": {
        "eval": [
          "EQ",
          "_.clhhmed_C0300_1_0.C0300_C",
          ""
        ]
      },
      "com#C0300#rule1C": {
        "eval": [
          "AND",
          "out.com#C0300#rule1CC",
          "out.com#C0100#rule1A"
        ],
        "action": {
          "print": {
            "message": "C0300C - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#C0400#rule1AA": {
        "eval": [
          "EQ",
          "_.clhhmed_C0400_1_0.C0400_A",
          ""
        ]
      },
      "com#C0400#rule1A": {
        "eval": [
          "AND",
          "out.com#C0400#rule1AA",
          "out.com#C0100#rule1A"
        ],
        "action": {
          "print": {
            "message": "C0400A - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#C0400#rule1BB": {
        "eval": [
          "EQ",
          "_.clhhmed_C0400_1_0.C0400_B",
          ""
        ]
      },
      "com#C0400#rule1B": {
        "eval": [
          "AND",
          "out.com#C0400#rule1BB",
          "out.com#C0100#rule1A"
        ],
        "action": {
          "print": {
            "message": "C0400B - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#C0400#rule1CC": {
        "eval": [
          "EQ",
          "_.clhhmed_C0400_1_0.C0400_C",
          ""
        ]
      },
      "com#C0400#rule1C": {
        "eval": [
          "AND",
          "out.com#C0400#rule1CC",
          "out.com#C0100#rule1A"
        ],
        "action": {
          "print": {
            "message": "C0400C - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#C0500#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_C0500_1_0.TotalScore",
          ""
        ]
      },
      "com#C0500#rule1": {
        "eval": [
          "AND",
          "out.com#C0500#rule1A",
          "out.com#C0100#rule1A"
        ],
        "action": {
          "print": {
            "message": "C0500 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#C1310#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_C1310_1_0.C1310_A",
          ""
        ],
        "action": {
          "print": {
            "message": "C1310A - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#C1310#rule1B": {
        "eval": [
          "EQ",
          "_.clhhmed_C1310_1_0.C1310_B",
          ""
        ],
        "action": {
          "print": {
            "message": "C1310B - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#C1310#rule1C": {
        "eval": [
          "EQ",
          "_.clhhmed_C1310_1_0.C1310_C",
          ""
        ],
        "action": {
          "print": {
            "message": "C1310C - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#C1310#rule1D": {
        "eval": [
          "EQ",
          "_.clhhmed_C1310_1_0.C1310_D",
          ""
        ],
        "action": {
          "print": {
            "message": "C1310D - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0160#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_D0160_1_0.totalSeverityScore",
          ""
        ],
        "action": {
          "print": {
            "message": "D0160 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0700#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_D0700_1_0.D0700",
          ""
        ],
        "action": {
          "print": {
            "message": "D0700 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#GG0130#rule1A1": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0130_2_0.GG0130_A_DischargePerformance",
          ""
        ]
      },
      "com#GG0130#rule1B1": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0130_2_0.GG0130_B_DischargePerformance",
          ""
        ]
      },
      "com#GG0130#rule1C1": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0130_2_0.GG0130_C_DischargePerformance",
          ""
        ]
      },
      "com#GG0130#rule1E1": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0130_2_0.GG0130_E_DischargePerformance",
          ""
        ]
      },
      "com#GG0130#rule1F1": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0130_2_0.GG0130_F_DischargePerformance",
          ""
        ]
      },
      "com#GG0130#rule1G1": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0130_2_0.GG0130_G_DischargePerformance",
          ""
        ]
      },
      "com#GG0130#rule1H1": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0130_2_0.GG0130_H_DischargePerformance",
          ""
        ]
      },
      "com#GG0130#rule1": {
        "eval": [
          "OR",
          "out.com#GG0130#rule1A1",
          "out.com#GG0130#rule1B1",
          "out.com#GG0130#rule1C1",
          "out.com#GG0130#rule1E1",
          "out.com#GG0130#rule1F1",
          "out.com#GG0130#rule1G1",
          "out.com#GG0130#rule1H1"
        ],
        "action": {
          "print": {
            "message": "GG0130 - (Self-care) should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#GG0170#rule1B": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_A_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1D": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_B_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1F": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_C_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1H": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_D_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1J": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_E_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1L": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_F_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1N": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_G_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1P": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_H_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1R": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_I_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1T": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_1_0.GG0170_J_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1V": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_K_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1X": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_L_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1Z": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_M_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1AB": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_N_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1AD": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_O_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1AF": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_P_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1AG": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_Q",
          ""
        ]
      },
      "com#GG0170#rule1AI": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_R_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1AJ": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_RR1",
          ""
        ]
      },
      "com#GG0170#rule1AK": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_SS1",
          ""
        ]
      },
      "com#GG0170#rule1AM": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_2_0.GG0170_S_DischargePerformance",
          ""
        ]
      },
      "com#GG0170#rule1": {
        "eval": [
          "AND",
          "out.com#GG0170#rule1B",
          "out.com#GG0170#rule1D",
          "out.com#GG0170#rule1F",
          "out.com#GG0170#rule1H",
          "out.com#GG0170#rule1J",
          "out.com#GG0170#rule1L",
          "out.com#GG0170#rule1N",
          "out.com#GG0170#rule1P",
          "out.com#GG0170#rule1R",
          "out.com#GG0170#rule1T",
          "out.com#GG0170#rule1V",
          "out.com#GG0170#rule1X",
          "out.com#GG0170#rule1Z",
          "out.com#GG0170#rule1AB",
          "out.com#GG0170#rule1AD",
          "out.com#GG0170#rule1AF",
          "out.com#GG0170#rule1AG",
          "out.com#GG0170#rule1AI",
          "out.com#GG0170#rule1AJ",
          "out.com#GG0170#rule1AK",
          "out.com#GG0170#rule1AM"
        ],
        "action": {
          "print": {
            "message": "GG0170 - Mobility should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#O0350#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_O0350_1_0.O0350",
          ""
        ],
        "action": {
          "print": {
            "message": "(O0350) Patient's COVID-19 Vaccination is up to date - should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#J0510#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_J0510_1_0.J0510",
          ""
        ],
        "action": {
          "print": {
            "message": "J0510 - Pain at sleep, Should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#J0520#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_J0520_1_0.J0520",
          ""
        ]
      },
      "com#J0520#rule1B": {
        "eval": [
          "NEQ",
          "_.clhhmed_J0510_1_0.J0510",
          "0"
        ]
      },
      "com#J0520#rule1": {
        "eval": [
          "AND",
          "out.com#J0520#rule1A",
          "out.com#J0520#rule1B"
        ],
        "action": {
          "print": {
            "message": "J0520 - Pain at therapy, Should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#J0530#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_J0530_1_0.J0530",
          ""
        ]
      },
      "com#J0530#rule1": {
        "eval": [
          "AND",
          "out.com#J0530#rule1A",
          "out.com#J0520#rule1B"
        ],
        "action": {
          "print": {
            "message": "J0530 - Pain at day activities, Should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#K0520#rule1A4": {
        "eval": [
          "EQ",
          "_.clhhmed_K0520_2_0.K0520_A4",
          ""
        ]
      },
      "com#K0520#rule1A5": {
        "eval": [
          "EQ",
          "_.clhhmed_K0520_2_0.K0520_A5",
          ""
        ]
      },
      "com#K0520#rule1B4": {
        "eval": [
          "EQ",
          "_.clhhmed_K0520_2_0.K0520_B4",
          ""
        ]
      },
      "com#K0520#rule1B5": {
        "eval": [
          "EQ",
          "_.clhhmed_K0520_2_0.K0520_B5",
          ""
        ]
      },
      "com#K0520#rule1C4": {
        "eval": [
          "EQ",
          "_.clhhmed_K0520_2_0.K0520_C4",
          ""
        ]
      },
      "com#K0520#rule1C5": {
        "eval": [
          "EQ",
          "_.clhhmed_K0520_2_0.K0520_C5",
          ""
        ]
      },
      "com#K0520#rule1D4": {
        "eval": [
          "EQ",
          "_.clhhmed_K0520_2_0.K0520_D4",
          ""
        ]
      },
      "com#K0520#rule1D5": {
        "eval": [
          "EQ",
          "_.clhhmed_K0520_2_0.K0520_D5",
          ""
        ]
      },
      "com#K0520#rule1E4": {
        "eval": [
          "EQ",
          "_.clhhmed_K0520_2_0.K0520_Z4",
          ""
        ]
      },
      "com#K0520#rule1E5": {
        "eval": [
          "EQ",
          "_.clhhmed_K0520_2_0.K0520_Z5",
          ""
        ]
      },
      "com#K0520#rule1": {
        "eval": [
          "AND",
          "out.com#K0520#rule1A4",
          "out.com#K0520#rule1A5",
          "out.com#K0520#rule1B4",
          "out.com#K0520#rule1B5",
          "out.com#K0520#rule1C4",
          "out.com#K0520#rule1C5",
          "out.com#K0520#rule1D4",
          "out.com#K0520#rule1D5",
          "out.com#K0520#rule1E4",
          "out.com#K0520#rule1E5"
        ],
        "action": {
          "print": {
            "message": "K0520 - Nutritional Approaches should be filled.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#O0110#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_O0110_1_0.cancerTreatment",
          ""
        ]
      },
      "com#O0110#rule1B": {
        "eval": [
          "EQ",
          "_.clhhmed_O0110_1_0.noneOfTheAbove",
          ""
        ]
      },
      "com#O0110#rule1C": {
        "eval": [
          "EQ",
          "_.clhhmed_O0110_1_0.other",
          ""
        ]
      },
      "com#O0110#rule1D": {
        "eval": [
          "EQ",
          "_.clhhmed_O0110_1_0.respiratoryTherapies",
          ""
        ]
      },
      "com#O0110#rule1": {
        "eval": [
          "AND",
          "out.com#O0110#rule1A",
          "out.com#O0110#rule1B",
          "out.com#O0110#rule1C",
          "out.com#O0110#rule1D"
        ],
        "action": {
          "print": {
            "message": "O0110 - Special Treatments, Procedures, and Programs should be filled.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1311#rule2A": {
        "eval": [
          "LTEQ",
          "_.clhhmed_M1311_1_0.m1311_a1",
          "0"
        ]
      },
      "com#M1311#rule2B": {
        "eval": [
          "LTEQ",
          "_.clhhmed_M1311_1_0.m1311_b1",
          "0"
        ]
      },
      "com#M1311#rule2C": {
        "eval": [
          "LTEQ",
          "_.clhhmed_M1311_1_0.m1311_c1",
          "0"
        ]
      },
      "com#M1311#rule1O": {
        "eval": [
          "AND",
          "out.com#M1311#rule2A",
          "out.com#M1311#rule2B",
          "out.com#M1311#rule2C"
        ]
      },
      "com#M1322#rule2A": {
        "eval": [
          "EQ",
          "_.clhhmed_M1322_1_0.m1322",
          ""
        ]
      },
      "com#M1322#rule2B": {
        "eval": [
          "EQ",
          "_.clhhmed_M1322_1_0.m1322",
          "0"
        ]
      },
      "com#M1322#rule2": {
        "eval": [
          "OR",
          "out.com#M1322#rule2A",
          "out.com#M1322#rule2B"
        ]
      },
      "com#M1324#rule1A": {
        "eval": [
          "NEQ",
          "_.clhhmed_M1324_1_0.m1324",
          "NA"
        ]
      },
      "com#M1324#rule1": {
        "eval": [
          "AND",
          "out.com#M1311#rule1O",
          "out.com#M1322#rule2",
          "out.com#M1324#rule1A"
        ],
        "action": {
          "print": {
            "message": "M1324 - If M1322 (Current Number of Stage 1 Pressure Ulcers) and M1311 (Current Number of Unhealed Pressure Ulcers at Each Stage) A1,B1 and C1 are all equal to [00,^], then M1324 (Stage of Most Problematic Unhealed Pressure Ulcer that is Stageable) is active it must be [NA].",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M2410#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M2410_1_0.m2410",
          ""
        ],
        "action": {
          "print": {
            "message": "M2410 - If M0100 =6,7, then M2410 (M0855) Inpatient facility admitted response should not be blank and if M0100(Reason for Assessment) is 9, then M2410_NA must be Checked.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M2301#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M2301_1_0.m2301",
          ""
        ],
        "action": {
          "print": {
            "message": "M2301 - If M0100 (Reason for completing Assessment) is 06,07,09 then M2301 (Emergent care) Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M2020#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M2020_1_0.m2020",
          ""
        ],
        "action": {
          "print": {
            "message": "M2020 - If M0100 (Reason for completing Assessment) = 09, then M2020 (Management of Oral Medications) should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M2005#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M2005_1_0.M2005",
          ""
        ],
        "action": {
          "print": {
            "message": "M2005 (Medication Intervention) Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#J1800#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_J1800_2_0.j1800",
          ""
        ],
        "action": {
          "print": {
            "message": "J1800 (Any Falls Since SOC/ROC) should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M2401#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_M2401_1_0.depressionInterventions",
          ""
        ]
      },
      "com#M2401#rule1B": {
        "eval": [
          "EQ",
          "_.clhhmed_M2401_1_0.dibeticFootCare",
          ""
        ]
      },
      "com#M2401#rule1C": {
        "eval": [
          "EQ",
          "_.clhhmed_M2401_1_0.fallsPreventionInterventions",
          ""
        ]
      },
      "com#M2401#rule1D": {
        "eval": [
          "EQ",
          "_.clhhmed_M2401_1_0.pressureUlcers",
          ""
        ]
      },
      "com#M2401#rule1E": {
        "eval": [
          "EQ",
          "_.clhhmed_M2401_1_0.ulcerTreatment",
          ""
        ]
      },
      "com#M2401#rule1F": {
        "eval": [
          "EQ",
          "_.clhhmed_M2401_1_0.interventionMigratePain",
          ""
        ]
      },
      "com#M2401#rule1": {
        "eval": [
          "OR",
          "out.com#M2401#rule1A",
          "out.com#M2401#rule1C",
          "out.com#M2401#rule1D",
          "out.com#M2401#rule1E",
          "out.com#M2401#rule1F"
        ],
        "action": {
          "print": {
            "message": "M2401 (Intervention Synopsis) in discharge tab all need to be documented.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1041#rule2": {
        "eval": [
          "EQ",
          "_.clhhmed_M1041_1_0.M1041",
          ""
        ],
        "action": {
          "print": {
            "message": "M1041 - Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1041#rule3A": {
        "eval": [
          "EQ",
          "_.clhhmed_M1041_1_0.M1041",
          "1"
        ]
      },
      "com#M1046#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_M1046_1_0.M1046",
          ""
        ]
      },
      "com#M1046#rule1": {
        "eval": [
          "AND",
          "out.com#M1046#rule1A",
          "out.com#M1041#rule3A"
        ],
        "action": {
          "print": {
            "message": "M1046 - If M1041  is equal to 01, then M1046 Influenza vaccine - Reason not rcvd should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#CareCoordinationContact#rule1": {
        "eval": [
          "EQ",
          "_.clskldcmn_CareCoordinationContact_1_0.comments",
          ""
        ],
        "action": {
          "print": {
            "message": "Care Co-Ordination notes should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#A2121#rule1A": {
        "eval": [
          "NEQ",
          "_.clhhmed_M2420_1_0.m2420",
          "1"
        ]
      },
      "com#A2121#rule1B": {
        "eval": [
          "NEQ",
          "_.clhhmed_M2420_1_0.m2420",
          "4"
        ]
      },
      "com#A2121#rule1C": {
        "eval": [
          "NEQ",
          "_.clhhmed_M2420_1_0.m2420",
          "UK"
        ]
      },
      "com#A2121#rule1D": {
        "eval": [
          "AND",
          "out.com#A2121#rule1A",
          "out.com#A2121#rule1B",
          "out.com#A2121#rule1C"
        ]
      },
      "com#A2121#rule1E": {
        "eval": [
          "EQ",
          "_.clhhmed_A2121_1_0.A2121",
          ""
        ]
      },
      "com#A2121#rule1": {
        "eval": [
          "AND",
          "out.com#A2123#rule1D",
          "out.com#A2123#rule1E"
        ],
        "action": {
          "print": {
            "message": "A2121 Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#B1300#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_B1300_1_0.b1300",
          ""
        ],
        "action": {
          "print": {
            "message": "B1300 Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#A2123#rule1A": {
        "eval": [
          "NEQ",
          "_.clhhmed_M2420_1_0.m2420",
          "2"
        ]
      },
      "com#A2123#rule1B": {
        "eval": [
          "NEQ",
          "_.clhhmed_M2420_1_0.m2420",
          "3"
        ]
      },
      "com#A2123#rule1C": {
        "eval": [
          "AND",
          "out.com#A2123#rule1A",
          "out.com#A2123#rule1B"
        ]
      },
      "com#A2123#rule1D": {
        "eval": [
          "EQ",
          "_.clhhmed_A2123_1_0.a2123",
          ""
        ]
      },
      "com#A2123#rule1": {
        "eval": [
          "AND",
          "out.com#A2123#rule1C",
          "out.com#A2123#rule1D"
        ],
        "action": {
          "print": {
            "message": "A2123 Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#J0510#rule2": {
        "eval": [
          "EQ",
          "_.clhhmed_J0510_1_0.J0510",
          "0"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "div-j0520",
              "div-j0530"
            ]
          }
        }
      },
      "com#M1330#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_M1330_1_0.m1330",
          ""
        ]
      },
      "com#M1330#rule1B": {
        "eval": [
          "EQ",
          "_.clhhmed_M1330_1_0.m1330",
          "0"
        ]
      },
      "com#M1330#rule1C": {
        "eval": [
          "EQ",
          "_.clhhmed_M1330_1_0.m1330",
          "3"
        ]
      },
      "com#M1330#rule2": {
        "eval": [
          "OR",
          "out.com#M1330#rule1A",
          "out.com#M1330#rule1B",
          "out.com#M1330#rule1C"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "div-m1332",
              "div-m1334"
            ]
          }
        }
      },
      "com#M1340#rule2": {
        "eval": [
          "NEQ",
          "_.clhhmed_M1340_1_0.m1340",
          "1"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "div-m1342"
            ]
          }
        }
      },
      "com#GG0170#rule2A": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_1_0.GG0170_I_SOC_ROC_Performance",
          "88"
        ]
      },
      "com#GG0170#rule2B": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_1_0.GG0170_I_SOC_ROC_Performance",
          "07"
        ]
      },
      "com#GG0170#rule2C": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_1_0.GG0170_I_SOC_ROC_Performance",
          "09"
        ]
      },
      "com#GG0170#rule2D": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_1_0.GG0170_I_SOC_ROC_Performance",
          "10"
        ]
      },
      "com#GG0170#rule2": {
        "eval": [
          "OR",
          "out.com#GG0170#rule2A",
          "out.com#GG0170#rule2B",
          "out.com#GG0170#rule2C",
          "out.com#GG0170#rule2D"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "div-gg0170J",
              "div-gg0170K",
              "div-gg0170L"
            ]
          }
        }
      },
      "com#GG0170#rule3A": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_1_0.GG0170_M_SOC_ROC_Performance",
          "88"
        ]
      },
      "com#GG0170#rule3B": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_1_0.GG0170_M_SOC_ROC_Performance",
          "07"
        ]
      },
      "com#GG0170#rule3C": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_1_0.GG0170_M_SOC_ROC_Performance",
          "09"
        ]
      },
      "com#GG0170#rule3D": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_1_0.GG0170_M_SOC_ROC_Performance",
          "10"
        ]
      },
      "com#GG0170#rule3": {
        "eval": [
          "OR",
          "out.com#GG0170#rule3A",
          "out.com#GG0170#rule3B",
          "out.com#GG0170#rule3C",
          "out.com#GG0170#rule3D"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "div-gg0170N",
              "div-gg0170O"
            ]
          }
        }
      },
      "com#GG0170#rule4A": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_1_0.GG0170_N_SOC_ROC_Performance",
          "88"
        ]
      },
      "com#GG0170#rule4B": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_1_0.GG0170_N_SOC_ROC_Performance",
          "07"
        ]
      },
      "com#GG0170#rule4C": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_1_0.GG0170_N_SOC_ROC_Performance",
          "09"
        ]
      },
      "com#GG0170#rule4D": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_1_0.GG0170_N_SOC_ROC_Performance",
          "10"
        ]
      },
      "com#GG0170#rule4": {
        "eval": [
          "OR",
          "out.com#GG0170#rule4A",
          "out.com#GG0170#rule4B",
          "out.com#GG0170#rule4C",
          "out.com#GG0170#rule4D"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "div-gg0170O",
              "div-gg0170O"
            ]
          }
        }
      },
      "com#GG0170#rule5": {
        "eval": [
          "EQ",
          "_.clhhmed_GG0170_1_0.GG0170_Q",
          "0"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "div-gg0170R",
              "div-gg0170S",
              "div-gg0170-rad1",
              "div-gg0170-rad2"
            ]
          }
        }
      },
      "com#M1041#rule1": {
        "eval": [
          "EQ",
          "_.clhhmed_M1041_1_0.M1041",
          "0"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "div-M1046"
            ]
          }
        }
      },
      "com#M1306#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_M1306_2_0.m1306",
          "0"
        ]
      },
      "com#M1306#rule1B": {
        "eval": [
          "EQ",
          "_.clhhmed_M1306_2_0.m1306",
          ""
        ]
      },
      "com#M1306#rule1": {
        "eval": [
          "OR",
          "out.com#M1306#rule1A",
          "out.com#M1306#rule1B"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "div-M1307",
              "div_M1311"
            ]
          }
        }
      },
      "com#M1311#rule1A": {
        "eval": [
          "LTEQ",
          "_.clhhmed_M1311_2_0.m1311_a1",
          "0"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "txt-M1311-a2"
            ]
          }
        }
      },
      "com#M1311#rule1B": {
        "eval": [
          "LTEQ",
          "_.clhhmed_M1311_2_0.m1311_b1",
          "0"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "txt-M1311-b2"
            ]
          }
        }
      },
      "com#M1311#rule1C": {
        "eval": [
          "LTEQ",
          "_.clhhmed_M1311_2_0.m1311_c1",
          "0"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "txt-M1311-c2"
            ]
          }
        }
      },
      "com#M1311#rule1D": {
        "eval": [
          "LTEQ",
          "_.clhhmed_M1311_2_0.m1311_d1",
          "0"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "txt-M1311-d2"
            ]
          }
        }
      },
      "com#M1311#rule1E": {
        "eval": [
          "LTEQ",
          "_.clhhmed_M1311_2_0.m1311_e1",
          "0"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "txt-M1311-e2"
            ]
          }
        }
      },
      "com#M1311#rule1F": {
        "eval": [
          "LTEQ",
          "_.clhhmed_M1311_2_0.m1311_f1",
          "0"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "txt-M1311-f2"
            ]
          }
        }
      },
      "com#J1800#rule2": {
        "eval": [
          "EQ",
          "_.clhhmed_J1800_2_0.j1800",
          "0"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "div-J1900"
            ]
          }
        }
      },
      "com#J1900#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_J1900_1_0.__j1800_2",
          "1"
        ]
      },
      "com#J1900#rule1B": {
        "eval": [
          "EQ",
          "_.clhhmed_J1900_1_0.injury",
          ""
        ]
      },
      "com#J1900#rule1C": {
        "eval": [
          "EQ",
          "_.clhhmed_J1900_1_0.majorInjury",
          ""
        ]
      },
      "com#J1900#rule1D": {
        "eval": [
          "EQ",
          "_.clhhmed_J1900_1_0.noInjury",
          ""
        ]
      },
      "com#J1900#rule1E": {
        "eval": [
          "OR",
          "out.com#J1900#rule1B",
          "out.com#J1900#rule1C",
          "out.com#J1900#rule1D"
        ]
      },
      "com#J1900#rule1": {
        "eval": [
          "AND",
          "out.com#J1900#rule1A",
          "out.com#J1900#rule1E"
        ],
        "action": {
          "print": {
            "message": "If J1800 (Any Falls Since SOC/ROC) = [1], then all active items from J1900 (Number of Falls Since SOC/ROC) A through C must not be empty and at least one of these items must be [1, 2]",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M2301#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_M2301_1_0.m2301",
          "0"
        ]
      },
      "com#M2301#rule1B": {
        "eval": [
          "EQ",
          "_.clhhmed_M2301_1_0.m2301",
          "UK"
        ]
      },
      "com#M2301#rule2": {
        "eval": [
          "OR",
          "out.com#M2301#rule1A",
          "out.com#M2301#rule1B"
        ],
        "action": {
          "skip": {
            "fieldInfo": [
              "div-M2310"
            ]
          }
        }
      },
      "com#M2310#rule1AA": {
        "eval": [
          "EQ",
          "_.clhhmed_M2310_1_0.__m2301",
          "1"
        ]
      },
      "com#M2310#rule1AB": {
        "eval": [
          "EQ",
          "_.clhhmed_M2310_1_0.__m2301",
          "2"
        ]
      },
      "com#M2310#rule1A": {
        "eval": [
          "OR",
          "out.com#M2310#rule1AA",
          "out.com#M2310#rule1AB"
        ]
      },
      "com#M2310#rule1BA": {
        "eval": [
          "NEQ",
          "_.clhhmed_M2310_1_0.isImproerMedication",
          "true"
        ]
      },
      "com#M2310#rule1BB": {
        "eval": [
          "NEQ",
          "_.clhhmed_M2310_1_0.isHypoglycemia",
          "true"
        ]
      },
      "com#M2310#rule1BC": {
        "eval": [
          "NEQ",
          "_.clhhmed_M2310_1_0.isOther",
          "true"
        ]
      },
      "com#M2310#rule1BD": {
        "eval": [
          "NEQ",
          "_.clhhmed_M2310_1_0.isReasonUnknown",
          "true"
        ]
      },
      "com#M2310#rule1B": {
        "eval": [
          "AND",
          "out.com#M2310#rule1BA",
          "out.com#M2310#rule1BB",
          "out.com#M2310#rule1BC",
          "out.com#M2310#rule1BD"
        ]
      },
      "com#M2310#rule1": {
        "eval": [
          "AND",
          "out.com#M2310#rule1A",
          "out.com#M2310#rule1B"
        ],
        "action": {
          "print": {
            "message": "M2310 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M2420#rule1A": {
        "eval": [
          "NEQ",
          "_.clhhmed_M2420_1_0.m2420",
          "2"
        ]
      },
      "com#M2420#rule1B": {
        "eval": [
          "NEQ",
          "_.clhhmed_M2420_1_0.m2420",
          "3"
        ]
      },
      "com#D0150#ruleA1": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_A1",
          ""
        ],
        "action": {
          "print": {
            "message": "D0150A1 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleA2": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_A2",
          "3"
        ]
      },
      "com#D0150#ruleA3": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_A2",
          "2"
        ]
      },
      "com#D0150#ruleB1": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_B1",
          ""
        ],
        "action": {
          "print": {
            "message": "D0150B1 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleB11": {
        "eval": [
          "NEQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_B1",
          "9"
        ]
      },
      "com#D0150#ruleB2": {
        "eval": [
          "AND",
          "out.com#D0150#ruleB22",
          "out.com#D0150#ruleB11"
        ],
        "action": {
          "print": {
            "message": "D0150B2 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleB22": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_B2",
          ""
        ]
      },
      "com#D0150#ruleB3": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_B2",
          "2"
        ]
      },
      "com#D0150#ruleB4": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_B2",
          "3"
        ]
      },
      "com#D0150#ruleC1": {
        "eval": [
          "AND",
          "out.com#D0150#ruleC11",
          "out.com#D0150#ruleN"
        ],
        "action": {
          "print": {
            "message": "D0150C1 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleC11": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_C1",
          ""
        ]
      },
      "com#D0150#ruleC2": {
        "eval": [
          "AND",
          "out.com#D0150#ruleC23",
          "out.com#D0150#ruleN"
        ],
        "action": {
          "print": {
            "message": "D0150C2 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleC21": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_C2",
          ""
        ]
      },
      "com#D0150#ruleC22": {
        "eval": [
          "NEQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_C1",
          "9"
        ]
      },
      "com#D0150#ruleC23": {
        "eval": [
          "AND",
          "out.com#D0150#ruleC21",
          "out.com#D0150#ruleC22"
        ]
      },
      "com#D0150#ruleD1": {
        "eval": [
          "AND",
          "out.com#D0150#ruleD11",
          "out.com#D0150#ruleN"
        ],
        "action": {
          "print": {
            "message": "D0150D1 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleD11": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_D1",
          ""
        ]
      },
      "com#D0150#ruleD2": {
        "eval": [
          "AND",
          "out.com#D0150#ruleD23",
          "out.com#D0150#ruleN"
        ],
        "action": {
          "print": {
            "message": "D0150D2 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleD21": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_D2",
          ""
        ]
      },
      "com#D0150#ruleD22": {
        "eval": [
          "NEQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_D1",
          "9"
        ]
      },
      "com#D0150#ruleD23": {
        "eval": [
          "AND",
          "out.com#D0150#ruleD21",
          "out.com#D0150#ruleD22"
        ]
      },
      "com#D0150#ruleE1": {
        "eval": [
          "AND",
          "out.com#D0150#ruleE11",
          "out.com#D0150#ruleN"
        ],
        "action": {
          "print": {
            "message": "D0150E1 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleE11": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_E1",
          ""
        ]
      },
      "com#D0150#ruleE2": {
        "eval": [
          "AND",
          "out.com#D0150#ruleE23",
          "out.com#D0150#ruleN"
        ],
        "action": {
          "print": {
            "message": "D0150E2 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleE21": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_E2",
          ""
        ]
      },
      "com#D0150#ruleE22": {
        "eval": [
          "NEQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_E1",
          "9"
        ]
      },
      "com#D0150#ruleE23": {
        "eval": [
          "AND",
          "out.com#D0150#ruleE22",
          "out.com#D0150#ruleE21"
        ]
      },
      "com#D0150#ruleF1": {
        "eval": [
          "AND",
          "out.com#D0150#ruleF11",
          "out.com#D0150#ruleN"
        ],
        "action": {
          "print": {
            "message": "D0150F1 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleF11": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_F1",
          ""
        ]
      },
      "com#D0150#ruleF2": {
        "eval": [
          "AND",
          "out.com#D0150#ruleF23",
          "out.com#D0150#ruleN"
        ],
        "action": {
          "print": {
            "message": "D0150F2 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleF21": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_F2",
          ""
        ]
      },
      "com#D0150#ruleF22": {
        "eval": [
          "NEQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_F1",
          "9"
        ]
      },
      "com#D0150#ruleF23": {
        "eval": [
          "AND",
          "out.com#D0150#ruleF22",
          "out.com#D0150#ruleF21"
        ]
      },
      "com#D0150#ruleG1": {
        "eval": [
          "AND",
          "out.com#D0150#ruleG11",
          "out.com#D0150#ruleN"
        ],
        "action": {
          "print": {
            "message": "D0150G1 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleG11": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_G1",
          ""
        ]
      },
      "com#D0150#ruleG2": {
        "eval": [
          "AND",
          "out.com#D0150#ruleG23",
          "out.com#D0150#ruleN"
        ],
        "action": {
          "print": {
            "message": "D0150G2 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleG21": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_G2",
          ""
        ]
      },
      "com#D0150#ruleG22": {
        "eval": [
          "NEQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_G1",
          "9"
        ]
      },
      "com#D0150#ruleG23": {
        "eval": [
          "AND",
          "out.com#D0150#ruleG22",
          "out.com#D0150#ruleG21"
        ]
      },
      "com#D0150#ruleH1": {
        "eval": [
          "AND",
          "out.com#D0150#ruleH11",
          "out.com#D0150#ruleN"
        ],
        "action": {
          "print": {
            "message": "D0150H1 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleH11": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_H1",
          ""
        ]
      },
      "com#D0150#ruleH2": {
        "eval": [
          "AND",
          "out.com#D0150#ruleH23",
          "out.com#D0150#ruleN"
        ],
        "action": {
          "print": {
            "message": "D0150H2 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleH21": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_H2",
          ""
        ]
      },
      "com#D0150#ruleH22": {
        "eval": [
          "NEQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_H1",
          "9"
        ]
      },
      "com#D0150#ruleH23": {
        "eval": [
          "AND",
          "out.com#D0150#ruleH22",
          "out.com#D0150#ruleH21"
        ]
      },
      "com#D0150#ruleI1": {
        "eval": [
          "AND",
          "out.com#D0150#ruleI11",
          "out.com#D0150#ruleN"
        ],
        "action": {
          "print": {
            "message": "D0150I1 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleI11": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_I1",
          ""
        ]
      },
      "com#D0150#ruleI2": {
        "eval": [
          "AND",
          "out.com#D0150#ruleI23",
          "out.com#D0150#ruleN"
        ],
        "action": {
          "print": {
            "message": "D0150I2 - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#D0150#ruleI21": {
        "eval": [
          "EQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_I2",
          ""
        ]
      },
      "com#D0150#ruleI22": {
        "eval": [
          "NEQ",
          "_.clhhmed_D0150_1_0.D0150.D0150_I1",
          "9"
        ]
      },
      "com#D0150#ruleI23": {
        "eval": [
          "AND",
          "out.com#D0150#ruleI22",
          "out.com#D0150#ruleI21"
        ]
      },
      "com#D0150#ruleN": {
        "eval": [
          "OR",
          "out.com#D0150#ruleB4",
          "out.com#D0150#ruleB3",
          "out.com#D0150#ruleA2",
          "out.com#D0150#ruleA3"
        ]
      },
      "com#PatientInformation#rule1": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0040.firstName",
          ""
        ],
        "action": {
          "print": {
            "message": "M0040 - First Name Should Not be Blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule10": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0150",
          ""
        ],
        "action": {
          "print": {
            "message": "M0150 - Current Payment Source Should Not be Blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule11": {
        "eval": [
          "OR",
          "out.com#PatientInformation#rule11B",
          "out.com#PatientInformation#rule11C"
        ],
        "action": {
          "print": {
            "message": "M0018 - Invalid NPI ID. Format is wrong. The non-blank value must contains ten digits.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule11A": {
        "eval": [
          "LENGTH",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0018.npiNumber"
        ]
      },
      "com#PatientInformation#rule11B": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0018.npiNumber",
          ""
        ]
      },
      "com#PatientInformation#rule11C": {
        "eval": [
          "NEQ",
          "out.com#PatientInformation#rule11A",
          "10"
        ]
      },
      "com#PatientInformation#rule12": {
        "eval": [
          "AND",
          "out.com#PatientInformation#rule12A",
          "out.com#PatientInformation#rule12B"
        ],
        "action": {
          "print": {
            "message": "Patient Information - Religion should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule12A": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.religion",
          ""
        ]
      },
      "com#PatientInformation#rule12B": {
        "eval": [
          "EQ",
          "_.cfg.vn_patienttracking_religion_required",
          "1"
        ]
      },
      "com#PatientInformation#rule13": {
        "eval": [
          "AND",
          "out.com#PatientInformation#rule13A",
          "out.com#PatientInformation#rule13B"
        ],
        "action": {
          "print": {
            "message": "If (M0064) Social Security Number “UK” response is unchecked, then (M0064) number field should be completed.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule13A": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0064.ssn",
          ""
        ]
      },
      "com#PatientInformation#rule13B": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0064.isUK",
          "true"
        ]
      },
      "com#PatientInformation#rule14": {
        "eval": [
          "AND",
          "out.com#PatientInformation#rule14A",
          "out.com#PatientInformation#rule14B"
        ],
        "action": {
          "print": {
            "message": "If M0010 (C M S Certification Number) is blank, then M0016 (Branch ID Number) must be equal to [N].",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule14A": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0010",
          ""
        ]
      },
      "com#PatientInformation#rule14B": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0016",
          "N"
        ]
      },
      "com#PatientInformation#rule15": {
        "eval": [
          "OR",
          "out.com#PatientInformation#rule15A",
          "out.com#PatientInformation#rule15D"
        ],
        "action": {
          "print": {
            "message": "Invalid Branch ID. The Branch ID submitted in this assessment should not be blank and the length of the branch ID must be 10 if it is not N or P.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule15A": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0016",
          ""
        ]
      },
      "com#PatientInformation#rule15B": {
        "eval": [
          "AND",
          "out.com#PatientInformation#rule15BA",
          "out.com#PatientInformation#rule15BB"
        ]
      },
      "com#PatientInformation#rule15BA": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0016",
          "N"
        ]
      },
      "com#PatientInformation#rule15BB": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0016",
          "P"
        ]
      },
      "com#PatientInformation#rule15C": {
        "eval": [
          "NEQ",
          "out.com#PatientInformation#rule15CA",
          "10"
        ]
      },
      "com#PatientInformation#rule15CA": {
        "eval": [
          "LENGTH",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0016"
        ]
      },
      "com#PatientInformation#rule15D": {
        "eval": [
          "AND",
          "out.com#PatientInformation#rule15C",
          "out.com#PatientInformation#rule15B"
        ]
      },
      "com#PatientInformation#rule16": {
        "eval": [
          "AND",
          "out.com#PatientInformation#rule16A",
          "out.com#PatientInformation#rule16B",
          "out.com#PatientInformation#rule16C"
        ],
        "action": {
          "print": {
            "message": "Patient Information - M0063 should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule16A": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0063.MBI",
          ""
        ]
      },
      "com#PatientInformation#rule16B": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0063.isNa",
          "true"
        ]
      },
      "com#PatientInformation#rule16C": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0063.medicareNo",
          ""
        ]
      },
      "com#PatientInformation#rule16D": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0063.medicareNo",
          ""
        ]
      },
      "com#PatientInformation#rule17": {
        "eval": [
          "AND",
          "out.com#PatientInformation#rule17F",
          "out.com#PatientInformation#rule16B",
          "out.com#PatientInformation#rule16D"
        ],
        "action": {
          "print": {
            "message": "M0063 - (Medicare Number) Incorrect format. If the first character is numeric (0 through 9), then the first 9 characters must be numeric. If the first character is a letter, then there must be 1 to 3 alphabetic characters followed by 6 or 9 numbers. Length should be 12 characters. It must not equal any of the following values: 111111111, 333333333, 999999999, 123456789.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule17A": {
        "eval": [
          "REGEX_NOT_MATCH",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0063.medicareNo",
          "^(?:[A-Za-z]{1,3}(?:[0-9]{6}|[0-9]{9})|[0-9]{9})$"
        ]
      },
      "com#PatientInformation#rule17B": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0063.medicareNo",
          "111111111"
        ]
      },
      "com#PatientInformation#rule17C": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0063.medicareNo",
          "333333333"
        ]
      },
      "com#PatientInformation#rule17D": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0063.medicareNo",
          "999999999"
        ]
      },
      "com#PatientInformation#rule17E": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0063.medicareNo",
          "123456789"
        ]
      },
      "com#PatientInformation#rule17F": {
        "eval": [
          "OR",
          "out.com#PatientInformation#rule17A",
          "out.com#PatientInformation#rule17B",
          "out.com#PatientInformation#rule17C",
          "out.com#PatientInformation#rule17D",
          "out.com#PatientInformation#rule17E"
        ]
      },
      "com#PatientInformation#rule18": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.cbsa",
          ""
        ],
        "action": {
          "print": {
            "message": "CBSA Should Not be Blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule19": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.county",
          ""
        ],
        "action": {
          "print": {
            "message": "COUNTY Should Not be Blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule2": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0040.lastName",
          ""
        ],
        "action": {
          "print": {
            "message": "M0040 - Last Name Should Not be Blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule3": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0050",
          ""
        ],
        "action": {
          "print": {
            "message": "M0050 - State Should Not be Blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule4": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0060",
          ""
        ],
        "action": {
          "print": {
            "message": "M0060 - Zipcode Should Not be Blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule5": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0066",
          ""
        ],
        "action": {
          "print": {
            "message": "M0066 - DOB Should Not be Blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule6": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0069",
          ""
        ],
        "action": {
          "print": {
            "message": "M0069 - Gender Should Not be Blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule7": {
        "eval": [
          "AND",
          "out.com#PatientInformation#rule7A",
          "out.com#PatientInformation#rule7B"
        ],
        "action": {
          "print": {
            "message": "M0065 - Medicaid Number Should Not be Blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule7A": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0065.medicaidNo",
          ""
        ]
      },
      "com#PatientInformation#rule7B": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0065.isNa",
          "true"
        ]
      },
      "com#PatientInformation#rule8": {
        "eval": [
          "EQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0010",
          ""
        ],
        "action": {
          "print": {
            "message": "(M0010) - CMS Certification # is blank at the OASIS. Please contact KanTime Support to rectify this error.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#N0415#rule2A": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.isTaking.N0415_A",
          ""
        ]
      },
      "com#N0415#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.indicationNoted.N0415_A",
          ""
        ]
      },
      "com#N0415#rule1AA": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.isTaking.N0415_A",
          "yes"
        ]
      },
      "com#N0415#rule11": {
        "eval": [
          "AND",
          "out.com#N0415#rule1A",
          "out.com#N0415#rule1AA"
        ],
        "action": {
          "print": {
            "message": "If N0415A1 is 'Yes',then Antipsychotic indication noted Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#N0415#rule2B": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.isTaking.N0415_E",
          ""
        ]
      },
      "com#N0415#rule1B": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.isTaking.N0415_E",
          "yes"
        ]
      },
      "com#N0415#rule1BB": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.indicationNoted.N0415_E",
          ""
        ]
      },
      "com#N0415#rule12": {
        "eval": [
          "AND",
          "out.com#N0415#rule1B",
          "out.com#N0415#rule1BB"
        ],
        "action": {
          "print": {
            "message": "If N0415E1 is 'Yes', then Anticoagulant indication noted Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#N0415#rule2C": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.isTaking.N0415_F",
          ""
        ]
      },
      "com#N0415#rule1C": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.isTaking.N0415_F",
          "yes"
        ]
      },
      "com#N0415#rule1CC": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.indicationNoted.N0415_F",
          ""
        ]
      },
      "com#N0415#rule13": {
        "eval": [
          "AND",
          "out.com#N0415#rule1C",
          "out.com#N0415#rule1CC"
        ],
        "action": {
          "print": {
            "message": "If N0415F1 is 'Yes', then Antibiotic indication noted Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#N0415#rule2D": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.isTaking.N0415_H",
          ""
        ]
      },
      "com#N0415#rule1D": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.isTaking.N0415_H",
          "yes"
        ]
      },
      "com#N0415#rule1DD": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.indicationNoted.N0415_H",
          ""
        ]
      },
      "com#N0415#rule14": {
        "eval": [
          "AND",
          "out.com#N0415#rule1D",
          "out.com#N0415#rule1DD"
        ],
        "action": {
          "print": {
            "message": "If N0415H1 is 'Yes', then Opioid indication noted Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#N0415#rule2E": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.isTaking.N0415_I",
          ""
        ]
      },
      "com#N0415#rule1E": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.isTaking.N0415_I",
          "yes"
        ]
      },
      "com#N0415#rule1EE": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.indicationNoted.N0415_I",
          ""
        ]
      },
      "com#N0415#rule15": {
        "eval": [
          "AND",
          "out.com#N0415#rule1E",
          "out.com#N0415#rule1EE"
        ],
        "action": {
          "print": {
            "message": "If N0415I1 is 'Yes', then Antiplatelet indication noted Should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#N0415#rule2F": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.isTaking.N0415_J",
          ""
        ]
      },
      "com#N0415#rule1F": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.isTaking.N0415_J",
          "yes"
        ]
      },
      "com#N0415#rule1FF": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.indicationNoted.N0415_J",
          ""
        ]
      },
      "com#N0415#rule16": {
        "eval": [
          "AND",
          "out.com#N0415#rule1F",
          "out.com#N0415#rule1FF"
        ],
        "action": {
          "print": {
            "message": "N0415 -  If J1 is Yes, Then J2 Need to be selected.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#N0415#rule2G": {
        "eval": [
          "EQ",
          "_.clhhmed_N0415_1_0.isTaking.N0415_Z",
          ""
        ]
      },
      "com#N0415#rule2H": {
        "eval": [
          "NEQ",
          "_.clhhmed_N0415_1_0.isTaking.N0415_Z",
          "yes"
        ]
      },
      "com#N0415#rule21": {
        "eval": [
          "AND",
          "out.com#N0415#rule2A",
          "out.com#N0415#rule2H"
        ],
        "action": {
          "print": {
            "message": "N0415- A1 is Mandatory.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#N0415#rule22": {
        "eval": [
          "AND",
          "out.com#N0415#rule2B",
          "out.com#N0415#rule2H"
        ],
        "action": {
          "print": {
            "message": "N0415- E1 is Mandatory.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#N0415#rule23": {
        "eval": [
          "AND",
          "out.com#N0415#rule2C",
          "out.com#N0415#rule2H"
        ],
        "action": {
          "print": {
            "message": "N0415- F1 is Mandatory.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#N0415#rule24": {
        "eval": [
          "AND",
          "out.com#N0415#rule2D",
          "out.com#N0415#rule2H"
        ],
        "action": {
          "print": {
            "message": "N0415- H1 is Mandatory.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#N0415#rule25": {
        "eval": [
          "AND",
          "out.com#N0415#rule2E",
          "out.com#N0415#rule2H"
        ],
        "action": {
          "print": {
            "message": "N0415- I1 is Mandatory.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#N0415#rule26": {
        "eval": [
          "AND",
          "out.com#N0415#rule2F",
          "out.com#N0415#rule2H"
        ],
        "action": {
          "print": {
            "message": "N0415- J1 is Mandatory.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#N0415#rule27": {
        "eval": [
          "AND",
          "out.com#N0415#rule2G",
          "out.com#N0415#rule2H"
        ],
        "action": {
          "print": {
            "message": "N0415- Z1 is Mandatory.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#M1307#rule1A": {
        "eval": [
          "EQ",
          "_.clhhmed_M1307_1_0.m1307",
          "2"
        ]
      },
      "com#M1307#rule1B": {
        "eval": [
          "EQ",
          "_.clhhmed_M1307_1_0.date",
          ""
        ]
      },
      "com#M1307#rule1": {
        "eval": [
          "AND",
          "out.com#M1307#rule1A",
          "out.com#M1307#rule1B"
        ],
        "action": {
          "print": {
            "message": "If M1307 (Oldest Stage II Pressure Ulcer that is present at discharge)=[02],then M1307 (Date Pressure Ulcer first identified) should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PatientInformation#rule9": {
        "eval": [
          "DEQ",
          "_.clskldcmn_PatientInformation_1_0.patientInformation.m0030",
          ""
        ],
        "action": {
          "print": {
            "message": "M0030 - SOC Date Should Not be Blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Vitals#rule1": {
        "eval": [
          "AND",
          "out.com#Vitals#rule1A",
          "out.com#Vitals#rule1B",
          "out.com#Vitals#rule1C",
          "out.com#Vitals#rule1D",
          "out.com#Vitals#rule1E",
          "out.com#Vitals#rule1F",
          "out.com#Vitals#rule1G",
          "out.com#Vitals#rule1H",
          "out.com#Vitals#rule1I",
          "out.com#Vitals#rule1J",
          "out.com#Vitals#rule1K",
          "out.com#Vitals#rule1L",
          "out.com#Vitals#rule1M",
          "out.com#Vitals#rule1N",
          "out.com#Vitals#rule1O",
          "out.com#Vitals#rule1P",
          "out.com#Vitals#rule1Q",
          "out.com#Vitals#rule1R",
          "out.com#Vitals#rule1S",
          "out.com#Vitals#rule1T"
        ],
        "action": {
          "print": {
            "message": "Vitals - Physician Notification values should be documented.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Vitals#rule1A": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.diastolicBPGT",
          ""
        ]
      },
      "com#Vitals#rule1B": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.diastolicBPLT",
          ""
        ]
      },
      "com#Vitals#rule1C": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.fastingBloodSugarGT",
          ""
        ]
      },
      "com#Vitals#rule1D": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.fastingBloodSugarLT",
          ""
        ]
      },
      "com#Vitals#rule1E": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.o2SatLT",
          ""
        ]
      },
      "com#Vitals#rule1F": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.painGT",
          ""
        ]
      },
      "com#Vitals#rule1G": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.pulseGT",
          ""
        ]
      },
      "com#Vitals#rule1H": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.pulseLT",
          ""
        ]
      },
      "com#Vitals#rule1I": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.randomBloodSugarGT",
          ""
        ]
      },
      "com#Vitals#rule1J": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.randomBloodSugarLT",
          ""
        ]
      },
      "com#Vitals#rule1K": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.respirationsGT",
          ""
        ]
      },
      "com#Vitals#rule1L": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.respirationsLT",
          ""
        ]
      },
      "com#Vitals#rule1M": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.systolicBPGT",
          ""
        ]
      },
      "com#Vitals#rule1N": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.systolicBPLT",
          ""
        ]
      },
      "com#Vitals#rule1O": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.temperatureGT",
          ""
        ]
      },
      "com#Vitals#rule1P": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.temperatureLT",
          ""
        ]
      },
      "com#Vitals#rule1Q": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.weightGT",
          ""
        ]
      },
      "com#Vitals#rule1R": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.notifyPhysicianof.weightLT",
          ""
        ]
      },
      "com#Vitals#rule1S": {
        "eval": [
          "EQ",
          "_.cfg.vn_physician_notificationvalue_required",
          "1"
        ]
      },
      "com#Vitals#rule2": {
        "eval": [
          "AND",
          "out.com#Vitals#rule2A",
          "out.com#Vitals#rule2B",
          "out.com#Vitals#rule2C"
        ],
        "action": {
          "print": {
            "message": "Vitals - Temperature under Vital Signs section should be documented.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Vitals#rule2A": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Vitals_1_0.isNA",
          "true"
        ]
      },
      "com#Vitals#rule2B": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.vitals.temp.value",
          ""
        ]
      },
      "com#Vitals#rule2C": {
        "eval": [
          "EQ",
          "_.cfg.vn_vitalsigntemp_required",
          "1"
        ]
      },
      "com#Vitals#rule3": {
        "eval": [
          "AND",
          "out.com#Vitals#rule2A",
          "out.com#Vitals#rule3B",
          "out.com#Vitals#rule3C"
        ],
        "action": {
          "print": {
            "message": "Vitals - Weight under Vital Signs section should be documented.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Vitals#rule3B": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.vitals.weight.value",
          ""
        ]
      },
      "com#Vitals#rule3C": {
        "eval": [
          "EQ",
          "_.cfg.vn_vitalsignweight_required",
          "1"
        ]
      },
      "com#Vitals#rule4": {
        "eval": [
          "AND",
          "out.com#Vitals#rule2A",
          "out.com#Vitals#rule4B"
        ],
        "action": {
          "print": {
            "message": "Vitals - Height under Vital Signs section should be documented.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Vitals#rule4B": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.vitals.height.value",
          ""
        ]
      },
      "com#Vitals#rule5": {
        "eval": [
          "AND",
          "out.com#Vitals#rule2A",
          "out.com#Vitals#rule5B",
          "out.com#Vitals#rule5C"
        ],
        "action": {
          "print": {
            "message": "Vitals - Respiratory info under Vital Signs section should be documented.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Vitals#rule5B": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.vitals.respiratory.value",
          ""
        ]
      },
      "com#Vitals#rule5C": {
        "eval": [
          "EQ",
          "_.cfg.vn_vitalsignresp_required",
          "1"
        ]
      },
      "com#Vitals#rule6": {
        "eval": [
          "AND",
          "out.com#Vitals#rule2A",
          "out.com#Vitals#rule6A",
          "out.com#Vitals#rule6B",
          "out.com#Vitals#rule6C"
        ],
        "action": {
          "print": {
            "message": "Vitals - O2 under Vital Signs section should be documented.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Vitals#rule6B": {
        "eval": [
          "AND",
          "out.com#Vitals#rule6BA",
          "out.com#Vitals#rule6BB"
        ]
      },
      "com#Vitals#rule6BA": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.vitals.o2Sat.valueOxygen",
          ""
        ]
      },
      "com#Vitals#rule6BB": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.vitals.o2Sat.valueAir",
          ""
        ]
      },
      "com#Vitals#rule6C": {
        "eval": [
          "EQ",
          "_.cfg.vn_vitalsigno2_required",
          "1"
        ]
      },
      "com#Vitals#rule7": {
        "eval": [
          "AND",
          "out.com#Vitals#rule7A",
          "out.com#Vitals#rule7B",
          "out.com#Vitals#rule7C",
          "out.com#Vitals#rule7D",
          "out.com#Vitals#rule2A"
        ],
        "action": {
          "print": {
            "message": "Vitals - Pulse under Vital Signs section should be documented.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Vitals#rule7A": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.vitals.pulse.apicalValue",
          ""
        ]
      },
      "com#Vitals#rule7B": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.vitals.pulse.radialValue",
          ""
        ]
      },
      "com#Vitals#rule7C": {
        "eval": [
          "EQ",
          "_.cfg.vn_vitalsignpulse_required",
          "1"
        ]
      },
      "com#Vitals#rule7D": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.vitals.pulse.branchialValue",
          ""
        ]
      },
      "com#Vitals#rule8": {
        "eval": [
          "AND",
          "out.com#Vitals#rule2A",
          "out.com#Vitals#rule8B",
          "out.com#Vitals#rule8C",
          "out.com#Vitals#rule8D",
          "out.com#Vitals#rule8E"
        ],
        "action": {
          "print": {
            "message": "Vitals - FBS/RBS under Vital Signs section should be documented.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Vitals#rule8B": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.vitals.bloodSugar.FBS",
          ""
        ]
      },
      "com#Vitals#rule8C": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.vitals.bloodSugar.RBS",
          ""
        ]
      },
      "com#Vitals#rule8D": {
        "eval": [
          "EQ",
          "_.cfg.vn_vitalsignfsbs_required",
          "1"
        ]
      },
      "com#Vitals#rule9": {
        "eval": [
          "AND",
          "out.com#Vitals#rule9A",
          "out.com#Vitals#rule9B",
          "out.com#Vitals#rule2A"
        ],
        "action": {
          "print": {
            "message": "Vitals - Blood Pressure under Vital Signs section should be documented.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Vitals#rule9A": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Vitals_1_0.vitals.bp.isBpNoted",
          "true"
        ]
      },
      "com#Vitals#rule9B": {
        "eval": [
          "EQ",
          "_.cfg.vn_vitalsignbp_required",
          "1"
        ]
      },
      "com#Vitals#rule1T": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Vitals_1_0.isNotifyPhy",
          "true"
        ]
      },
      "com#Vitals#rule6A": {
        "eval": [
          "OR",
          "out.com#Vitals#rule6AA",
          "out.com#Vitals#rule6AB"
        ]
      },
      "com#Vitals#rule6AA": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Vitals_1_0.context",
          "true"
        ]
      },
      "com#Vitals#rule6AB": {
        "eval": [
          "EQ",
          "_.clskldcmn_Vitals_1_0.isEval",
          "true"
        ]
      },
      "com#Vitals#rule8E": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Vitals_1_0.context",
          "true"
        ]
      },
      "com#OasisInformation#rule1A": {
        "eval": [
          "NEQ",
          "_.clskldcmn_OasisInformation_1_0.isStandardPrecautions",
          "true"
        ]
      },
      "com#OasisInformation#rule1B": {
        "eval": [
          "EQ",
          "_.cfg.vn_patient_tolerated_session_required",
          "1"
        ]
      },
      "com#OasisInformation#rule1": {
        "eval": [
          "AND",
          "out.com#OasisInformation#rule1A",
          "out.com#OasisInformation#rule1B"
        ],
        "action": {
          "print": {
            "message": "Standard Precautions is Mandatory to Submit the OASIS Assessment.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#OasisInformation#rule2": {
        "eval": [
          "AND",
          "out.com#OasisInformation#rule2A",
          "out.com#OasisInformation#rule2B"
        ],
        "action": {
          "print": {
            "message": "Patient Tolerated is Mandatory to Submit the OASIS Assessment.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#OasisInformation#rule2A": {
        "eval": [
          "NEQ",
          "_.clskldcmn_OasisInformation_1_0.isPatientTolearted",
          "true"
        ]
      },
      "com#OasisInformation#rule2B": {
        "eval": [
          "EQ",
          "_.cfg.vn_standard_precaution_required",
          "1"
        ]
      },
      "com#Cardiovascular#rule1A": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.associatedwith.isActivity",
          "true"
        ]
      },
      "com#Cardiovascular#rule1B": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.associatedwith.isShortnessofBreath",
          "true"
        ]
      },
      "com#Cardiovascular#rule1C": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.associatedwith.isSweats",
          "true"
        ]
      },
      "com#Cardiovascular#rule1D": {
        "eval": [
          "EQ",
          "_.clskldcmn_Cardiovascular_2_0.capillaryRefill.chkCapillaryrefill",
          ""
        ]
      },
      "com#Cardiovascular#rule1E": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.capillaryRefill.lessOrMore",
          "true"
        ]
      },
      "com#Cardiovascular#rule1F": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chestPain.checked",
          "true"
        ]
      },
      "com#Cardiovascular#rule1G": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chestPain.isAche",
          "true"
        ]
      },
      "com#Cardiovascular#rule1H": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chestPain.isAnginal",
          "true"
        ]
      },
      "com#Cardiovascular#rule1I": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chestPain.isDull",
          "true"
        ]
      },
      "com#Cardiovascular#rule1J": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chestPain.isLocalized",
          "true"
        ]
      },
      "com#Cardiovascular#rule1K": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chestPain.isPostural",
          "true"
        ]
      },
      "com#Cardiovascular#rule1L": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chestPain.isRadiating",
          "true"
        ]
      },
      "com#Cardiovascular#rule1M": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chestPain.isSharp",
          "true"
        ]
      },
      "com#Cardiovascular#rule1N": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chestPain.isSubsternal",
          "true"
        ]
      },
      "com#Cardiovascular#rule1O": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chestPain.isVise-like",
          "true"
        ]
      },
      "com#Cardiovascular#rule1P": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chkClaudication",
          "true"
        ]
      },
      "com#Cardiovascular#rule1Q": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chkCramps",
          "true"
        ]
      },
      "com#Cardiovascular#rule1R": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chkDependent",
          "true"
        ]
      },
      "com#Cardiovascular#rule1S": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chkEdema",
          "true"
        ]
      },
      "com#Cardiovascular#rule1T": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chkFatigue",
          "true"
        ]
      },
      "com#Cardiovascular#rule1U": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chkLeft",
          "true"
        ]
      },
      "com#Cardiovascular#rule1V": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chkPalpitations",
          "true"
        ]
      },
      "com#Cardiovascular#rule1W": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chkPedal",
          "true"
        ]
      },
      "com#Cardiovascular#rule1X": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chkRight",
          "true"
        ]
      },
      "com#Cardiovascular#rule1Y": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.chkSacral",
          "true"
        ]
      },
      "com#Cardiovascular#rule1Z": {
        "eval": [
          "EQ",
          "_.clskldcmn_Cardiovascular_2_0.diseaseManagementProblemsExplain",
          ""
        ]
      },
      "com#Cardiovascular#rule1AA": {
        "eval": [
          "EQ",
          "_.clskldcmn_Cardiovascular_2_0.frequencyDuration",
          ""
        ]
      },
      "com#Cardiovascular#rule1BB": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.heartSounds.isMurmur",
          "true"
        ]
      },
      "com#Cardiovascular#rule1CC": {
        "eval": [
          "EQ",
          "_.clskldcmn_Cardiovascular_2_0.heartSounds.value",
          ""
        ]
      },
      "com#Cardiovascular#rule1DD": {
        "eval": [
          "EQ",
          "_.clskldcmn_Cardiovascular_2_0.howRelieved",
          ""
        ]
      },
      "com#Cardiovascular#rule1EE": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.isNA",
          "true"
        ]
      },
      "com#Cardiovascular#rule1FF": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.nonPitting.chkLLE",
          "true"
        ]
      },
      "com#Cardiovascular#rule1GG": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.nonPitting.chkNonPitting",
          "true"
        ]
      },
      "com#Cardiovascular#rule1HH": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.nonPitting.chkRLE",
          "true"
        ]
      },
      "com#Cardiovascular#rule1II": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.npf",
          "true"
        ]
      },
      "com#Cardiovascular#rule1JJ": {
        "eval": [
          "EQ",
          "_.clskldcmn_Cardiovascular_2_0.otherComments",
          ""
        ]
      },
      "com#Cardiovascular#rule1KK": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.pacemaker.checked",
          "true"
        ]
      },
      "com#Cardiovascular#rule1LL": {
        "eval": [
          "EQ",
          "_.clskldcmn_Cardiovascular_2_0.pacemaker.comments",
          ""
        ]
      },
      "com#Cardiovascular#rule1MM": {
        "eval": [
          "EQ",
          "_.clskldcmn_Cardiovascular_2_0.pacemaker.date",
          ""
        ]
      },
      "com#Cardiovascular#rule1NN": {
        "eval": [
          "EQ",
          "_.clskldcmn_Cardiovascular_2_0.pacemaker.lastDateChecked",
          ""
        ]
      },
      "com#Cardiovascular#rule1OO": {
        "eval": [
          "EQ",
          "_.clskldcmn_Cardiovascular_2_0.pacemaker.type",
          ""
        ]
      },
      "com#Cardiovascular#rule1PP": {
        "eval": [
          "EQ",
          "_.clskldcmn_Cardiovascular_2_0.pitting.LLE",
          ""
        ]
      },
      "com#Cardiovascular#rule1QQ": {
        "eval": [
          "EQ",
          "_.clskldcmn_Cardiovascular_2_0.pitting.RLE",
          ""
        ]
      },
      "com#Cardiovascular#rule1RR": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Cardiovascular_2_0.pitting.chkPitting",
          "true"
        ]
      },
      "com#Cardiovascular#rule1SS": {
        "eval": [
          "EQ",
          "_.clskldcmn_Cardiovascular_2_0.txtDependent",
          ""
        ]
      },
      "com#Cardiovascular#rule1TT": {
        "eval": [
          "EQ",
          "_.cfg.vn_cardiovascular_required",
          "1"
        ]
      },
      "com#Cardiovascular#rule1": {
        "eval": [
          "AND",
          "out.com#Cardiovascular#rule1A",
          "out.com#Cardiovascular#rule1B",
          "out.com#Cardiovascular#rule1C",
          "out.com#Cardiovascular#rule1D",
          "out.com#Cardiovascular#rule1E",
          "out.com#Cardiovascular#rule1F",
          "out.com#Cardiovascular#rule1G",
          "out.com#Cardiovascular#rule1H",
          "out.com#Cardiovascular#rule1I",
          "out.com#Cardiovascular#rule1J",
          "out.com#Cardiovascular#rule1K",
          "out.com#Cardiovascular#rule1L",
          "out.com#Cardiovascular#rule1M",
          "out.com#Cardiovascular#rule1N",
          "out.com#Cardiovascular#rule1O",
          "out.com#Cardiovascular#rule1P",
          "out.com#Cardiovascular#rule1Q",
          "out.com#Cardiovascular#rule1R",
          "out.com#Cardiovascular#rule1S",
          "out.com#Cardiovascular#rule1T",
          "out.com#Cardiovascular#rule1U",
          "out.com#Cardiovascular#rule1V",
          "out.com#Cardiovascular#rule1W",
          "out.com#Cardiovascular#rule1X",
          "out.com#Cardiovascular#rule1Y",
          "out.com#Cardiovascular#rule1Z",
          "out.com#Cardiovascular#rule1AA",
          "out.com#Cardiovascular#rule1BB",
          "out.com#Cardiovascular#rule1CC",
          "out.com#Cardiovascular#rule1DD",
          "out.com#Cardiovascular#rule1EE",
          "out.com#Cardiovascular#rule1FF",
          "out.com#Cardiovascular#rule1GG",
          "out.com#Cardiovascular#rule1HH",
          "out.com#Cardiovascular#rule1II",
          "out.com#Cardiovascular#rule1JJ",
          "out.com#Cardiovascular#rule1KK",
          "out.com#Cardiovascular#rule1LL",
          "out.com#Cardiovascular#rule1MM",
          "out.com#Cardiovascular#rule1NN",
          "out.com#Cardiovascular#rule1OO",
          "out.com#Cardiovascular#rule1PP",
          "out.com#Cardiovascular#rule1QQ",
          "out.com#Cardiovascular#rule1RR",
          "out.com#Cardiovascular#rule1SS",
          "out.com#Cardiovascular#rule1TT"
        ],
        "action": {
          "print": {
            "message": "Cardiovascular section details should be filled.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Respiratory#rule1A": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Respiratory_2_0.Cannula",
          "true"
        ]
      },
      "com#Respiratory#rule1B": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Respiratory_2_0.Mask",
          "true"
        ]
      },
      "com#Respiratory#rule1C": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Respiratory_2_0.Trach",
          "true"
        ]
      },
      "com#Respiratory#rule1D": {
        "eval": [
          "EQ",
          "_.clskldcmn_Respiratory_2_0.anterior",
          ""
        ]
      },
      "com#Respiratory#rule1E": {
        "eval": [
          "EQ",
          "_.clskldcmn_Respiratory_2_0.cough",
          ""
        ]
      },
      "com#Respiratory#rule1F": {
        "eval": [
          "EQ",
          "_.clskldcmn_Respiratory_2_0.diseaseManagementandTeaching",
          ""
        ]
      },
      "com#Respiratory#rule1G": {
        "eval": [
          "EQ",
          "_.clskldcmn_Respiratory_2_0.dme",
          ""
        ]
      },
      "com#Respiratory#rule1H": {
        "eval": [
          "EQ",
          "_.clskldcmn_Respiratory_2_0.dyspnea",
          ""
        ]
      },
      "com#Respiratory#rule1I": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Respiratory_2_0.hasOxygen",
          "true"
        ]
      },
      "com#Respiratory#rule1J": {
        "eval": [
          "EQ",
          "_.clskldcmn_Respiratory_2_0.intermittentTreatmentsExplain",
          ""
        ]
      },
      "com#Respiratory#rule1K": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Respiratory_2_0.isAccessoryMuscleUsed",
          "true"
        ]
      },
      "com#Respiratory#rule1L": {
        "eval": [
          "EQ",
          "_.clskldcmn_Respiratory_2_0.isIntermittentTreatments",
          ""
        ]
      },
      "com#Respiratory#rule1M": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Respiratory_2_0.isNA",
          "true"
        ]
      },
      "com#Respiratory#rule1N": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Respiratory_2_0.isOther",
          "true"
        ]
      },
      "com#Respiratory#rule1O": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Respiratory_2_0.npf",
          "true"
        ]
      },
      "com#Respiratory#rule1P": {
        "eval": [
          "EQ",
          "_.clskldcmn_Respiratory_2_0.o2",
          ""
        ]
      },
      "com#Respiratory#rule1Q": {
        "eval": [
          "EQ",
          "_.clskldcmn_Respiratory_2_0.o2OnRoomAir",
          ""
        ]
      },
      "com#Respiratory#rule1R": {
        "eval": [
          "EQ",
          "_.clskldcmn_Respiratory_2_0.o2saturation",
          ""
        ]
      },
      "com#Respiratory#rule1S": {
        "eval": [
          "EQ",
          "_.clskldcmn_Respiratory_2_0.otherBreathSound",
          ""
        ]
      },
      "com#Respiratory#rule1T": {
        "eval": [
          "EQ",
          "_.clskldcmn_Respiratory_2_0.positioningnecessaryforimprovedbreathing",
          ""
        ]
      },
      "com#Respiratory#rule1U": {
        "eval": [
          "EQ",
          "_.clskldcmn_Respiratory_2_0.posterior",
          ""
        ]
      },
      "com#Respiratory#rule1V": {
        "eval": [
          "EQ",
          "_.clskldcmn_Respiratory_2_0.trachsize_type",
          ""
        ]
      },
      "com#Respiratory#rule1W": {
        "eval": [
          "EQ",
          "_.clskldcmn_Respiratory_2_0.whoManages",
          ""
        ]
      },
      "com#Respiratory#rule1X": {
        "eval": [
          "EQ",
          "_.cfg.vn_vitalsignrespiratory_required",
          "1"
        ]
      },
      "com#Respiratory#rule1": {
        "eval": [
          "AND",
          "out.com#Respiratory#rule1A",
          "out.com#Respiratory#rule1B",
          "out.com#Respiratory#rule1C",
          "out.com#Respiratory#rule1D",
          "out.com#Respiratory#rule1E",
          "out.com#Respiratory#rule1F",
          "out.com#Respiratory#rule1G",
          "out.com#Respiratory#rule1H",
          "out.com#Respiratory#rule1I",
          "out.com#Respiratory#rule1J",
          "out.com#Respiratory#rule1K",
          "out.com#Respiratory#rule1L",
          "out.com#Respiratory#rule1M",
          "out.com#Respiratory#rule1N",
          "out.com#Respiratory#rule1O",
          "out.com#Respiratory#rule1P",
          "out.com#Respiratory#rule1Q",
          "out.com#Respiratory#rule1R",
          "out.com#Respiratory#rule1S",
          "out.com#Respiratory#rule1T",
          "out.com#Respiratory#rule1U",
          "out.com#Respiratory#rule1V",
          "out.com#Respiratory#rule1W",
          "out.com#Respiratory#rule1X"
        ],
        "action": {
          "print": {
            "message": "Respiratory section details should be filled.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Genitourinary#rule1A": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.amount",
          ""
        ]
      },
      "com#Genitourinary#rule1B": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.describeSkinAroundStoma",
          ""
        ]
      },
      "com#Genitourinary#rule1C": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.diapers",
          ""
        ]
      },
      "com#Genitourinary#rule1D": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.diseaseMngtProblem",
          ""
        ]
      },
      "com#Genitourinary#rule1E": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.folyInsertedDate",
          ""
        ]
      },
      "com#Genitourinary#rule1F": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.french",
          ""
        ]
      },
      "com#Genitourinary#rule1G": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.frequency",
          ""
        ]
      },
      "com#Genitourinary#rule1H": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.inflatedBalloon",
          ""
        ]
      },
      "com#Genitourinary#rule1I": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.irrigationSolType",
          ""
        ]
      },
      "com#Genitourinary#rule1J": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.lastChangedDate",
          ""
        ]
      },
      "com#Genitourinary#rule1K": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.ostomyCareManagedBY",
          ""
        ]
      },
      "com#Genitourinary#rule1L": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.otherColor",
          ""
        ]
      },
      "com#Genitourinary#rule1M": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.otherDesc",
          ""
        ]
      },
      "com#Genitourinary#rule1N": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.patientTolearated",
          ""
        ]
      },
      "com#Genitourinary#rule1O": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.returns",
          ""
        ]
      },
      "com#Genitourinary#rule1P": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.type",
          ""
        ]
      },
      "com#Genitourinary#rule1Q": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.urinaryIncontinenceOccurs",
          ""
        ]
      },
      "com#Genitourinary#rule1R": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.urineclarity",
          ""
        ]
      },
      "com#Genitourinary#rule1S": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.urinecolor",
          ""
        ]
      },
      "com#Genitourinary#rule1T": {
        "eval": [
          "EQ",
          "_.clskldcmn_Genitourinary_2_0.urineodor",
          ""
        ]
      },
      "com#Genitourinary#rule1U": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.isBurning",
          "true"
        ]
      },
      "com#Genitourinary#rule1V": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.isDiapers",
          "true"
        ]
      },
      "com#Genitourinary#rule1W": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.isFoleyInserted",
          "true"
        ]
      },
      "com#Genitourinary#rule1X": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.isHematuria",
          "true"
        ]
      },
      "com#Genitourinary#rule1Y": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.isHesitancy",
          "true"
        ]
      },
      "com#Genitourinary#rule1Z": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.isHxUTIs",
          "true"
        ]
      },
      "com#Genitourinary#rule1AA": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.isNocturia",
          "true"
        ]
      },
      "com#Genitourinary#rule1BB": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.isOliguria",
          "true"
        ]
      },
      "com#Genitourinary#rule1CC": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.isOther",
          "true"
        ]
      },
      "com#Genitourinary#rule1DD": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.isSuprapubic",
          "true"
        ]
      },
      "com#Genitourinary#rule1EE": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.isUrgency",
          "true"
        ]
      },
      "com#Genitourinary#rule1FF": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.isUrinaryIncontinence",
          "true"
        ]
      },
      "com#Genitourinary#rule1GG": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.isUrinaryRetention",
          "true"
        ]
      },
      "com#Genitourinary#rule1HH": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.isUrostomy",
          "true"
        ]
      },
      "com#Genitourinary#rule1II": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.isWithoutDifficulty",
          "true"
        ]
      },
      "com#Genitourinary#rule1JJ": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.noProblemFound",
          "true"
        ]
      },
      "com#Genitourinary#rule1KK": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Genitourinary_2_0.notApplicable",
          "true"
        ]
      },
      "com#Genitourinary#rule1LL": {
        "eval": [
          "EQ",
          "_.cfg.vn_genitourinary_required",
          "1"
        ]
      },
      "com#Genitourinary#rule1": {
        "eval": [
          "AND",
          "out.com#Genitourinary#rule1A",
          "out.com#Genitourinary#rule1B",
          "out.com#Genitourinary#rule1C",
          "out.com#Genitourinary#rule1D",
          "out.com#Genitourinary#rule1E",
          "out.com#Genitourinary#rule1F",
          "out.com#Genitourinary#rule1G",
          "out.com#Genitourinary#rule1H",
          "out.com#Genitourinary#rule1I",
          "out.com#Genitourinary#rule1J",
          "out.com#Genitourinary#rule1K",
          "out.com#Genitourinary#rule1L",
          "out.com#Genitourinary#rule1M",
          "out.com#Genitourinary#rule1N",
          "out.com#Genitourinary#rule1O",
          "out.com#Genitourinary#rule1P",
          "out.com#Genitourinary#rule1Q",
          "out.com#Genitourinary#rule1R",
          "out.com#Genitourinary#rule1S",
          "out.com#Genitourinary#rule1T",
          "out.com#Genitourinary#rule1U",
          "out.com#Genitourinary#rule1V",
          "out.com#Genitourinary#rule1W",
          "out.com#Genitourinary#rule1X",
          "out.com#Genitourinary#rule1Y",
          "out.com#Genitourinary#rule1Z",
          "out.com#Genitourinary#rule1AA",
          "out.com#Genitourinary#rule1BB",
          "out.com#Genitourinary#rule1CC",
          "out.com#Genitourinary#rule1DD",
          "out.com#Genitourinary#rule1EE",
          "out.com#Genitourinary#rule1FF",
          "out.com#Genitourinary#rule1GG",
          "out.com#Genitourinary#rule1HH",
          "out.com#Genitourinary#rule1II",
          "out.com#Genitourinary#rule1JJ",
          "out.com#Genitourinary#rule1KK",
          "out.com#Genitourinary#rule1LL"
        ],
        "action": {
          "print": {
            "message": "Genitourinary Section should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Gastrointestinal#rule1A": {
        "eval": [
          "EQ",
          "_.clskldcmn_Gastrointestinal_1_0.abdomen",
          ""
        ]
      },
      "com#Gastrointestinal#rule1B": {
        "eval": [
          "EQ",
          "_.clskldcmn_Gastrointestinal_1_0.frequency",
          ""
        ]
      },
      "com#Gastrointestinal#rule1C": {
        "eval": [
          "EQ",
          "_.clskldcmn_Gastrointestinal_1_0.activeDesc",
          ""
        ]
      },
      "com#Gastrointestinal#rule1D": {
        "eval": [
          "EQ",
          "_.clskldcmn_Gastrointestinal_1_0.bowelRegimeProgram",
          ""
        ]
      },
      "com#Gastrointestinal#rule1E": {
        "eval": [
          "EQ",
          "_.clskldcmn_Gastrointestinal_1_0.bowelSounds",
          ""
        ]
      },
      "com#Gastrointestinal#rule1F": {
        "eval": [
          "EQ",
          "_.clskldcmn_Gastrointestinal_1_0.freqOfStools",
          ""
        ]
      },
      "com#Gastrointestinal#rule1G": {
        "eval": [
          "EQ",
          "_.clskldcmn_Gastrointestinal_1_0.hyperactiveDesc",
          ""
        ]
      },
      "com#Gastrointestinal#rule1H": {
        "eval": [
          "EQ",
          "_.clskldcmn_Gastrointestinal_1_0.hypoactiveDesc",
          ""
        ]
      },
      "com#Gastrointestinal#rule1I": {
        "eval": [
          "EQ",
          "_.clskldcmn_Gastrointestinal_1_0.laxativeUse",
          ""
        ]
      },
      "com#Gastrointestinal#rule1J": {
        "eval": [
          "EQ",
          "_.clskldcmn_Gastrointestinal_1_0.laxativeUseOtherDesc",
          ""
        ]
      },
      "com#Gastrointestinal#rule1K": {
        "eval": [
          "EQ",
          "_.clskldcmn_Gastrointestinal_1_0.otherDesc",
          ""
        ]
      },
      "com#Gastrointestinal#rule1L": {
        "eval": [
          "EQ",
          "_.clskldcmn_Gastrointestinal_1_0.otomy",
          ""
        ]
      },
      "com#Gastrointestinal#rule1M": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isConstipation",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1N": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isDiarrhea",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1O": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isFlatulence",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1P": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isGallbladderProblem",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1Q": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isHemorrhoids",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1R": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isHernias",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1S": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isImpaction",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1T": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isIndigestion",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1U": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isJaundice",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1V": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isMelena",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1W": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isNausea",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1X": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isOther",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1Y": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isPain",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1Z": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isRectalBleeding",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1AA": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isUlcers",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1BB": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.isVomiting",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1CC": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.noProblemFound",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1DD": {
        "eval": [
          "NEQ",
          "_.clskldcmn_Gastrointestinal_1_0.notApplicable",
          "true"
        ]
      },
      "com#Gastrointestinal#rule1EE": {
        "eval": [
          "EQ",
          "_.cfg.vn_gastrointestinal_required",
          "1"
        ]
      },
      "com#Gastrointestinal#rule1": {
        "eval": [
          "AND",
          "out.com#Gastrointestinal#rule1A",
          "out.com#Gastrointestinal#rule1B",
          "out.com#Gastrointestinal#rule1C",
          "out.com#Gastrointestinal#rule1D",
          "out.com#Gastrointestinal#rule1E",
          "out.com#Gastrointestinal#rule1F",
          "out.com#Gastrointestinal#rule1G",
          "out.com#Gastrointestinal#rule1H",
          "out.com#Gastrointestinal#rule1I",
          "out.com#Gastrointestinal#rule1J",
          "out.com#Gastrointestinal#rule1K",
          "out.com#Gastrointestinal#rule1L",
          "out.com#Gastrointestinal#rule1M",
          "out.com#Gastrointestinal#rule1N",
          "out.com#Gastrointestinal#rule1O",
          "out.com#Gastrointestinal#rule1P",
          "out.com#Gastrointestinal#rule1Q",
          "out.com#Gastrointestinal#rule1R",
          "out.com#Gastrointestinal#rule1S",
          "out.com#Gastrointestinal#rule1T",
          "out.com#Gastrointestinal#rule1U",
          "out.com#Gastrointestinal#rule1V",
          "out.com#Gastrointestinal#rule1W",
          "out.com#Gastrointestinal#rule1X",
          "out.com#Gastrointestinal#rule1Y",
          "out.com#Gastrointestinal#rule1Z",
          "out.com#Gastrointestinal#rule1AA",
          "out.com#Gastrointestinal#rule1BB",
          "out.com#Gastrointestinal#rule1CC",
          "out.com#Gastrointestinal#rule1DD",
          "out.com#Gastrointestinal#rule1EE"
        ],
        "action": {
          "print": {
            "message": "Gastrointestinal should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PsychosocialProblems#rule1A": {
        "eval": [
          "EQ",
          "_.clskldcmn_PsychosocialProblems_1_0.copingChangeList",
          ""
        ]
      },
      "com#PsychosocialProblems#rule1B": {
        "eval": [
          "EQ",
          "_.clskldcmn_PsychosocialProblems_1_0.deficitsDesc",
          ""
        ]
      },
      "com#PsychosocialProblems#rule1C": {
        "eval": [
          "EQ",
          "_.clskldcmn_PsychosocialProblems_1_0.depressedFrom",
          ""
        ]
      },
      "com#PsychosocialProblems#rule1D": {
        "eval": [
          "EQ",
          "_.clskldcmn_PsychosocialProblems_1_0.describeAboveAbnormalFindingDesc",
          ""
        ]
      },
      "com#PsychosocialProblems#rule1E": {
        "eval": [
          "EQ",
          "_.clskldcmn_PsychosocialProblems_1_0.educationLevelDesc",
          ""
        ]
      },
      "com#PsychosocialProblems#rule1F": {
        "eval": [
          "EQ",
          "_.clskldcmn_PsychosocialProblems_1_0.evidenceOfAbuseDataOtherDesc",
          ""
        ]
      },
      "com#PsychosocialProblems#rule1G": {
        "eval": [
          "EQ",
          "_.clskldcmn_PsychosocialProblems_1_0.explainDesc",
          ""
        ]
      },
      "com#PsychosocialProblems#rule1H": {
        "eval": [
          "EQ",
          "_.clskldcmn_PsychosocialProblems_1_0.explainSleepRestDesc",
          ""
        ]
      },
      "com#PsychosocialProblems#rule1I": {
        "eval": [
          "EQ",
          "_.clskldcmn_PsychosocialProblems_1_0.inappropriateResponseList",
          ""
        ]
      },
      "com#PsychosocialProblems#rule1J": {
        "eval": [
          "EQ",
          "_.clskldcmn_PsychosocialProblems_1_0.otherDesc",
          ""
        ]
      },
      "com#PsychosocialProblems#rule1K": {
        "eval": [
          "EQ",
          "_.clskldcmn_PsychosocialProblems_1_0.spiritualResourcePhoneNoDesc",
          ""
        ]
      },
      "com#PsychosocialProblems#rule1L": {
        "eval": [
          "EQ",
          "_.clskldcmn_PsychosocialProblems_1_0.treatmentDesc",
          ""
        ]
      },
      "com#PsychosocialProblems#rule1M": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isActual",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1N": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isAdequate",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1O": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isAngry",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1P": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isDenialProblems",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1Q": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isDepressed",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1R": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isDifficultyCoping",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1S": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isDiscouraged",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1T": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isDisorganized",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1U": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isEvidenceAbuseNeglectExploitation",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1V": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isEvidenceOfAbuseDataOther",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1W": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isEvidenceOfAbuseDataPhysical",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1X": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isExplainSleepRest",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1Y": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isFinancial",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1Z": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isFlatAffect",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1AA": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isFunctional",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1BB": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isHallucinations",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1CC": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isInabilityRecognizeProblems",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1DD": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isInabilityToCope",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1EE": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isInadequate",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1FF": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isInappropriateFollowThroughPast",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1GG": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isInappropriateReasonCaregiverClinician",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1HH": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isIndecisive",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1II": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isLackConcentration",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1JJ": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isLackMotivation",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1KK": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isLanguageBarrier",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1LL": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isLearningBarrier",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1MM": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isMania",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1NN": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isMental",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1OO": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isNeedsInterpreter",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1PP": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isNotApplicable",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1QQ": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isNpf",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1RR": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isOther",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1SS": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isPhysical",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1TT": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isPotential",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1UU": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isPsychosocial",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1VV": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isSleepRest",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1WW": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isSpiritualCultural",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1XX": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isUnableRead",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1YY": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isUnableReadWrite",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1ZZ": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isUnrealisticExpectations",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1AAA": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isVerbalEmotional",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1BBB": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isWithdrawn",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1CCC": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isUnableWrite",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule1": {
        "eval": [
          "AND",
          "out.com#PsychosocialProblems#rule1A",
          "out.com#PsychosocialProblems#rule1B",
          "out.com#PsychosocialProblems#rule1C",
          "out.com#PsychosocialProblems#rule1D",
          "out.com#PsychosocialProblems#rule1E",
          "out.com#PsychosocialProblems#rule1F",
          "out.com#PsychosocialProblems#rule1G",
          "out.com#PsychosocialProblems#rule1H",
          "out.com#PsychosocialProblems#rule1I",
          "out.com#PsychosocialProblems#rule1J",
          "out.com#PsychosocialProblems#rule1K",
          "out.com#PsychosocialProblems#rule1L",
          "out.com#PsychosocialProblems#rule1M",
          "out.com#PsychosocialProblems#rule1N",
          "out.com#PsychosocialProblems#rule1O",
          "out.com#PsychosocialProblems#rule1P",
          "out.com#PsychosocialProblems#rule1Q",
          "out.com#PsychosocialProblems#rule1R",
          "out.com#PsychosocialProblems#rule1S",
          "out.com#PsychosocialProblems#rule1T",
          "out.com#PsychosocialProblems#rule1U",
          "out.com#PsychosocialProblems#rule1V",
          "out.com#PsychosocialProblems#rule1W",
          "out.com#PsychosocialProblems#rule1X",
          "out.com#PsychosocialProblems#rule1Y",
          "out.com#PsychosocialProblems#rule1Z",
          "out.com#PsychosocialProblems#rule1AA",
          "out.com#PsychosocialProblems#rule1BB",
          "out.com#PsychosocialProblems#rule1CC",
          "out.com#PsychosocialProblems#rule1DD",
          "out.com#PsychosocialProblems#rule1EE",
          "out.com#PsychosocialProblems#rule1FF",
          "out.com#PsychosocialProblems#rule1GG",
          "out.com#PsychosocialProblems#rule1HH",
          "out.com#PsychosocialProblems#rule1II",
          "out.com#PsychosocialProblems#rule1JJ",
          "out.com#PsychosocialProblems#rule1KK",
          "out.com#PsychosocialProblems#rule1LL",
          "out.com#PsychosocialProblems#rule1MM",
          "out.com#PsychosocialProblems#rule1NN",
          "out.com#PsychosocialProblems#rule1OO",
          "out.com#PsychosocialProblems#rule1PP",
          "out.com#PsychosocialProblems#rule1QQ",
          "out.com#PsychosocialProblems#rule1RR",
          "out.com#PsychosocialProblems#rule1SS",
          "out.com#PsychosocialProblems#rule1TT",
          "out.com#PsychosocialProblems#rule1UU",
          "out.com#PsychosocialProblems#rule1VV",
          "out.com#PsychosocialProblems#rule1WW",
          "out.com#PsychosocialProblems#rule1XX",
          "out.com#PsychosocialProblems#rule1YY",
          "out.com#PsychosocialProblems#rule1ZZ",
          "out.com#PsychosocialProblems#rule1AAA",
          "out.com#PsychosocialProblems#rule1BBB",
          "out.com#PsychosocialProblems#rule1CCC",
          "out.com#PsychosocialProblems#rule2C",
          "out.com#PsychosocialProblems#rule2B"
        ],
        "action": {
          "print": {
            "message": "Psychosocial Problems - should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PsychosocialProblems#rule2A": {
        "eval": [
          "NEQ",
          "_.clskldcmn_PsychosocialProblems_1_0.isNotApplicable",
          "true"
        ]
      },
      "com#PsychosocialProblems#rule2B": {
        "eval": [
          "EQ",
          "_.clskldcmn_PsychosocialProblems_1_0.primarLanguageDesc",
          ""
        ]
      },
      "com#PsychosocialProblems#rule2C": {
        "eval": [
          "EQ",
          "_.cfg.vn_psychosocial_required",
          "1"
        ]
      },
      "com#PsychosocialProblems#rule2D": {
        "eval": [
          "EQ",
          "_.cfg.vn_psychosocialprimarylanguage_required",
          "1"
        ]
      },
      "com#PsychosocialProblems#rule2": {
        "eval": [
          "AND",
          "out.com#PsychosocialProblems#rule2A",
          "out.com#PsychosocialProblems#rule2B",
          "out.com#PsychosocialProblems#rule2D",
          "out.com#PsychosocialProblems#rule1QQ"
        ],
        "action": {
          "print": {
            "message": "Psychosocial Primary Language should not be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#PrimaryReasonForHomeHealth#rule1A": {
        "eval": [
          "EQ",
          "_.clskldcmn_PrimaryReasonForHomeHealth_1_0.primaryHealthDesc",
          ""
        ]
      },
      "com#PrimaryReasonForHomeHealth#rule1B": {
        "eval": [
          "EQ",
          "_.cfg.vn_primaryreson_required",
          "1"
        ]
      },
      "com#PrimaryReasonForHomeHealth#rule1": {
        "eval": [
          "AND",
          "out.com#PrimaryReasonForHomeHealth#rule1A",
          "out.com#PrimaryReasonForHomeHealth#rule1B"
        ],
        "action": {
          "print": {
            "message": "Primary Reason for Home Health should be documented.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#NutritionalRequirements#rule1A": {
        "eval": [
          "LISTCUSTOMDELETE",
          "_.clskldcmn_NutritionalRequirements_2_0.nutritionalRequirements",
          "isDeleted"
        ]
      },
      "com#NutritionalRequirements#rule1B": {
        "eval": [
          "LENGTH",
          "_.clskldcmn_NutritionalRequirements_2_0.nutritionalRequirements"
        ]
      },
      "com#NutritionalRequirements#rule1C": {
        "eval": [
          "LENGTH",
          "out.com#NutritionalRequirements#rule1A"
        ]
      },
      "com#NutritionalRequirements#rule1E": {
        "eval": [
          "EQ",
          "_.cfg.vn_submisionrule__485item",
          "1"
        ]
      },
      "com#NutritionalRequirements#rule1D": {
        "eval": [
          "EQ",
          "out.com#NutritionalRequirements#rule1C",
          "out.com#NutritionalRequirements#rule1B"
        ]
      },
      "com#NutritionalRequirements#rule1": {
        "eval": [
          "AND",
          "out.com#NutritionalRequirements#rule1D",
          "out.com#NutritionalRequirements#rule1E"
        ],
        "action": {
          "print": {
            "message": "Nutritional Requirements cannot be blank.",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#MentalStatus#rule1AA": {
        "eval": [
          "LISTCUSTOMDELETE",
          "_.clskldcmn_MentalStatus_1_0.mentalStatus",
          "isDeleted"
        ]
      },
      "com#MentalStatus#rule1AB": {
        "eval": [
          "LENGTH",
          "_.clskldcmn_MentalStatus_1_0.mentalStatus"
        ]
      },
      "com#MentalStatus#rule1AC": {
        "eval": [
          "LENGTH",
          "out.com#MentalStatus#rule1AA"
        ]
      },
      "com#MentalStatus#rule1A": {
        "eval": [
          "EQ",
          "out.com#MentalStatus#rule1AB",
          "out.com#MentalStatus#rule1AC"
        ]
      },
      "com#MentalStatus#rule1B": {
        "eval": [
          "NEQ",
          "_.clskldcmn_MentalStatus_1_0.notApplicable",
          "true"
        ]
      },
      "com#MentalStatus#rule1C": {
        "eval": [
          "EQ",
          "_.cfg.vn_submisionrule__485item",
          "1"
        ]
      },
      "com#MentalStatus#rule1": {
        "eval": [
          "AND",
          "out.com#MentalStatus#rule1A",
          "out.com#MentalStatus#rule1B",
          "out.com#MentalStatus#rule1C"
        ],
        "action": {
          "print": {
            "message": "Mental Status - should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#AssessmentSummary#rule1A": {
        "eval": [
          "EQ",
          "_.clskldcmn_AssessmentSummary_1_0.assessmentSummaryNote",
          ""
        ]
      },
      "com#AssessmentSummary#rule1B": {
        "eval": [
          "EQ",
          "_.cfg.vn_assessmentsummary_required",
          "1"
        ]
      },
      "com#AssessmentSummary#rule1": {
        "eval": [
          "AND",
          "out.com#AssessmentSummary#rule1A",
          "out.com#AssessmentSummary#rule1B"
        ],
        "action": {
          "print": {
            "message": "Assessment Summary - Assessment Summary Note should not be blank",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Timesheet#rule1A": {
        "eval": [
          "EQ",
          "_.clcmn_Timesheet_5_0.checkin",
          ""
        ]
      },
      "com#Timesheet#rule1B": {
        "eval": [
          "NEQ",
          "_.clcmn_Timesheet_5_0.VisitType",
          "notVisited"
        ]
      },
      "com#Timesheet#rule2A": {
        "eval": [
          "EQ",
          "_.clcmn_Timesheet_5_0.checkout",
          ""
        ],
        "action": {
          "print": {
            "message": "Check out time must be performed",
            "fieldInfo": "",
            "printType": "error"
          }
        }
      },
      "com#Timesheet#rule2B": {
        "eval": [
          "NEQ",
          "_.clcmn_Timesheet_5_0.VisitType",
          "notVisited"
        ]
      }
    }

module.exports = { rules };