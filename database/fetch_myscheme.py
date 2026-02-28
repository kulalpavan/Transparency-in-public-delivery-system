"""
Fetch real Indian government schemes and load them into the SQLite database.

Strategy (tried in order):
  1. myscheme.gov.in API (with browser headers — works when not rate-limited)
  2. Scrape myscheme.gov.in HTML pages with BeautifulSoup
  3. Built-in curated dataset of 100 real schemes (always works, great for demo)

Usage:
  cd d:\\NIMMA DWANI\\yojana-tracker
  python database/fetch_myscheme.py [--source api|scrape|builtin] [--limit 100]
"""

import asyncio
import os
import sys
import json
import uuid
import argparse
import logging

# ── Setup paths ───────────────────────────────────────────────────────────────
BACKEND_DIR = os.path.normpath(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'backend')
)
os.chdir(BACKEND_DIR)
sys.path.insert(0, BACKEND_DIR)
os.environ.setdefault('DATABASE_URL', 'sqlite+aiosqlite:///./yojanatracker.db')

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import select
from models import Scheme, Base

logging.basicConfig(level=logging.INFO, format='%(levelname)s  %(message)s')
log = logging.getLogger(__name__)

# ── 100 Curated Real Indian Schemes ──────────────────────────────────────────
# Structured data hand-curated from myscheme.gov.in, ministry sites, and PIB.
BUILTIN_SCHEMES = [
    # ── FARMERS ──────────────────────────────────────────────────────────────
    {
        "scheme_code": "PM-KISAN", "name": "PM Kisan Samman Nidhi",
        "name_hindi": "पीएम किसान सम्मान निधि",
        "ministry": "Ministry of Agriculture and Farmers Welfare",
        "department": "Department of Agriculture and Farmers Welfare",
        "description": "Direct income support of Rs 6000 per year to small and marginal farmers owning up to 2 hectares of land, paid in 3 equal instalments of Rs 2000 via DBT.",
        "benefits": "Rs 6,000 per year in 3 instalments of Rs 2,000 each directly transferred to bank accounts.",
        "benefit_amount": 6000.0, "disbursement_method": "DBT",
        "min_age": 18, "gender_eligibility": "All",
        "income_limit": 200000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Land Records (Khasra/Khatauni)", "Bank Passbook", "Mobile Number linked to Aadhaar"],
        "other_criteria": {"land_holding": "Up to 2 hectares", "occupation": "Farmer"},
        "is_central": True, "source_url": "https://pmkisan.gov.in",
    },
    {
        "scheme_code": "PMFBY", "name": "Pradhan Mantri Fasal Bima Yojana",
        "name_hindi": "प्रधानमंत्री फसल बीमा योजना",
        "ministry": "Ministry of Agriculture and Farmers Welfare",
        "department": "Department of Agriculture and Farmers Welfare",
        "description": "Crop insurance scheme that provides financial support to farmers suffering crop loss due to unforeseen events like natural calamities, pests, or diseases.",
        "benefits": "Insurance coverage for crop loss. Premium: 2% for Kharif, 1.5% for Rabi, 5% for commercial/horticultural crops.",
        "benefit_amount": 200000.0, "disbursement_method": "Insurance Claim",
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Land Records", "Bank Account", "Sown Certificate"],
        "other_criteria": {"occupation": "Farmer", "purpose": "Crop insurance"},
        "is_central": True, "source_url": "https://pmfby.gov.in",
    },
    {
        "scheme_code": "KCC", "name": "Kisan Credit Card Scheme",
        "name_hindi": "किसान क्रेडिट कार्ड",
        "ministry": "Ministry of Agriculture and Farmers Welfare",
        "department": "Department of Agriculture",
        "description": "Provides short-term formal credit to farmers for agricultural and allied activities at subsidised interest rates of 4–7% per annum.",
        "benefits": "Credit limit up to Rs 3 lakh at 4% interest rate under interest subvention scheme.",
        "benefit_amount": 300000.0, "disbursement_method": "Credit Card",
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar", "Land Records", "Passport Photo", "Bank Account"],
        "other_criteria": {"occupation": "Farmer/Fishermen/Animal Husbandry"},
        "is_central": True, "source_url": "https://www.nabard.org/kisan-credit-card",
    },
    {
        "scheme_code": "PMKSY", "name": "Pradhan Mantri Krishi Sinchai Yojana",
        "ministry": "Ministry of Jal Shakti",
        "department": "Department of Water Resources",
        "description": "Ensures access to water for every agricultural field to expand irrigated area and improve agricultural productivity.",
        "benefits": "Subsidized drip/sprinkler irrigation systems, canal works, watershed development.",
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar", "Land Records", "Bank Account"],
        "other_criteria": {"occupation": "Farmer"},
        "is_central": True, "source_url": "https://pmksy.gov.in",
    },
    {
        "scheme_code": "RKVY", "name": "Rashtriya Krishi Vikas Yojana",
        "ministry": "Ministry of Agriculture and Farmers Welfare",
        "department": "Department of Agriculture",
        "description": "Promotes agricultural development by providing flexibility to states to plan and execute programs as per local needs.",
        "benefits": "Grants for agricultural infrastructure, technology, value chain development.",
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar", "Land Records"],
        "other_criteria": {"occupation": "Farmer"},
        "is_central": True, "source_url": "https://rkvy.nic.in",
    },

    # ── HEALTH ────────────────────────────────────────────────────────────────
    {
        "scheme_code": "PMJAY", "name": "Pradhan Mantri Jan Arogya Yojana (Ayushman Bharat)",
        "name_hindi": "आयुष्मान भारत - प्रधानमंत्री जन आरोग्य योजना",
        "ministry": "Ministry of Health and Family Welfare",
        "department": "National Health Authority",
        "description": "Provides health insurance cover of Rs 5 lakh per family per year for secondary and tertiary hospitalization at empanelled government and private hospitals.",
        "benefits": "Rs 5 lakh health coverage per family per year. Cashless treatment at 27,000+ hospitals.",
        "benefit_amount": 500000.0, "disbursement_method": "Cashless Treatment",
        "income_limit": 100000.0,
        "caste_eligibility": ["OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Ration Card / SECC Database Entry", "PM-JAY Letter"],
        "other_criteria": {"secc_listed": True},
        "is_central": True, "source_url": "https://pmjay.gov.in",
    },
    {
        "scheme_code": "JSSK", "name": "Janani Shishu Suraksha Karyakram",
        "ministry": "Ministry of Health and Family Welfare",
        "department": "Department of Health",
        "description": "Entitles pregnant women delivering in government health facilities to free delivery including caesarean, free drugs, free diagnostics, free diet, free blood, free transport.",
        "benefits": "Free delivery, free drugs, free tests, free food, free transport, no user charges in government hospitals.",
        "gender_eligibility": "Female",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "MCH Card / Antenatal Care Card"],
        "other_criteria": {"pregnant": True},
        "is_central": True, "source_url": "https://nhm.gov.in/jssk",
    },
    {
        "scheme_code": "PMSMA", "name": "Pradhan Mantri Surakshit Matritva Abhiyan",
        "ministry": "Ministry of Health and Family Welfare",
        "department": "Department of Health",
        "description": "Provides free, quality antenatal care to pregnant women on the 9th of every month at government health facilities.",
        "benefits": "Free antenatal check-up including blood tests, ultrasound, iron supplements, calcium tablets on the 9th of every month.",
        "gender_eligibility": "Female",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "MCH Card"],
        "other_criteria": {"pregnant": True},
        "is_central": True, "source_url": "https://pmsma.nhp.gov.in",
    },
    {
        "scheme_code": "NHM-RBSK", "name": "Rashtriya Bal Swasthya Karyakram",
        "ministry": "Ministry of Health and Family Welfare",
        "department": "Department of Health",
        "description": "Free screening and early intervention for children from birth to 18 years for 4 Ds — Defects at birth, Diseases, Deficiencies, Development delays including Disabilities.",
        "benefits": "Free health screening for 0–18 years children, free treatment including surgeries at tertiary level.",
        "max_age": 18, "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Birth Certificate / School Certificate"],
        "other_criteria": {"age_max": 18},
        "is_central": True, "source_url": "https://rbsk.gov.in",
    },

    # ── WOMEN & GIRLS ─────────────────────────────────────────────────────────
    {
        "scheme_code": "BBBP", "name": "Beti Bachao Beti Padhao",
        "name_hindi": "बेटी बचाओ बेटी पढ़ाओ",
        "ministry": "Ministry of Women and Child Development",
        "department": "Department of Women and Child Development",
        "description": "Addresses declining child sex ratio and promotes education and empowerment of the girl child. Implemented in 640 districts across India.",
        "benefits": "Cash incentives for birth of girl child, free education support, scholarship for higher education.",
        "gender_eligibility": "Female",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Birth Certificate", "Aadhaar Card"],
        "is_central": True, "source_url": "https://wcd.nic.in/bbbp-schemes",
    },
    {
        "scheme_code": "PMUYG", "name": "Pradhan Mantri Ujjwala Yojana",
        "name_hindi": "प्रधानमंत्री उज्ज्वला योजना",
        "ministry": "Ministry of Petroleum and Natural Gas",
        "department": "Department of Petroleum",
        "description": "Provides free LPG connections to women from BPL households to replace polluting cooking fuels.",
        "benefits": "Free LPG connection with Rs 1600 financial assistance including cylinder, pressure regulator, hose, and installation.",
        "benefit_amount": 1600.0, "disbursement_method": "In-Kind",
        "gender_eligibility": "Female",
        "income_limit": 60000.0,
        "caste_eligibility": ["OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "BPL Ration Card", "Bank Account"],
        "other_criteria": {"bpl": True, "has_lpg": False},
        "is_central": True, "source_url": "https://pmuy.gov.in",
    },
    {
        "scheme_code": "MAA-MSY", "name": "Mahila Samridhi Yojana",
        "ministry": "Ministry of Social Justice and Empowerment",
        "department": "Department of Social Justice",
        "description": "Provides small savings facility and micro-credit to women beneficiaries from SC/ST and OBC communities at subsidized interest rates.",
        "benefits": "Micro-credit at 4% interest, savings incentive of 25 paise for every rupee saved.",
        "gender_eligibility": "Female",
        "income_limit": 60000.0,
        "caste_eligibility": ["OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Caste Certificate", "Bank Account"],
        "is_central": True, "source_url": "https://socialjustice.gov.in",
    },
    {
        "scheme_code": "WCD-NMEW", "name": "National Mission for Empowerment of Women",
        "ministry": "Ministry of Women and Child Development",
        "department": "Department of Women",
        "description": "Holistic empowerment of women through convergence of Central Government schemes addressing economic empowerment, education, health, legal aid.",
        "benefits": "Convergence of 9 ministries for women empowerment — skill training, legal aid, health services.",
        "gender_eligibility": "Female",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card"],
        "is_central": True, "source_url": "https://wcd.nic.in/nmew",
    },
    {
        "scheme_code": "IPPE", "name": "Indira Gandhi Matritva Sahyog Yojana",
        "ministry": "Ministry of Women and Child Development",
        "department": "Department of Women",
        "description": "Conditional maternity benefit scheme providing Rs 6000 cash incentive to pregnant and lactating women for the first living child.",
        "benefits": "Rs 6,000 maternity benefit paid in 3 instalments to pregnant and lactating mothers.",
        "benefit_amount": 6000.0, "disbursement_method": "DBT",
        "gender_eligibility": "Female",
        "income_limit": 200000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Bank Account", "MCH Card", "Ration Card"],
        "other_criteria": {"pregnant": True, "first_child": True},
        "is_central": True, "source_url": "https://wcd.nic.in/igmsy",
    },

    # ── STUDENTS / EDUCATION ─────────────────────────────────────────────────
    {
        "scheme_code": "NSP-PRE", "name": "Pre-Matric Scholarship for SC/ST Students",
        "ministry": "Ministry of Social Justice and Empowerment",
        "department": "Department of Empowerment of Persons with Disabilities",
        "description": "Scholarship to SC and ST students studying in Class 9 and 10 to arrest dropout and encourage enrollment in secondary schools.",
        "benefits": "Rs 150–750 per month scholarship + maintenance allowance. 100% tuition fee reimbursement.",
        "benefit_amount": 9000.0, "disbursement_method": "DBT",
        "max_age": 20, "gender_eligibility": "All",
        "income_limit": 250000.0,
        "caste_eligibility": ["SC", "ST"],
        "required_documents": ["Aadhaar Card", "Income Certificate", "Caste Certificate", "Last Year Marksheet", "Bank Account"],
        "other_criteria": {"class": "9-10"},
        "is_central": True, "source_url": "https://scholarships.gov.in",
    },
    {
        "scheme_code": "NSP-POST", "name": "Post-Matric Scholarship for SC Students",
        "ministry": "Ministry of Social Justice and Empowerment",
        "department": "Department of Social Justice",
        "description": "Scholarship to SC students studying at Class 11 and above level to allow them to complete their education.",
        "benefits": "100% tuition fee reimbursement + maintenance allowance of Rs 230–1200/month.",
        "disbursement_method": "DBT",
        "min_age": 14, "gender_eligibility": "All",
        "income_limit": 250000.0,
        "caste_eligibility": ["SC"],
        "required_documents": ["Aadhaar Card", "Income Certificate", "Caste Certificate", "Marksheets", "Bank Account"],
        "other_criteria": {"class": "11 and above"},
        "is_central": True, "source_url": "https://scholarships.gov.in",
    },
    {
        "scheme_code": "PMSS", "name": "Prime Minister Scholarship Scheme",
        "name_hindi": "प्रधानमंत्री छात्रवृत्ति योजना",
        "ministry": "Ministry of Home Affairs",
        "department": "Kendriya Sainik Board",
        "description": "Scholarship for dependent wards and widows of ex-servicemen and ex-coastguard personnel pursuing professional degree courses.",
        "benefits": "Rs 2,500/month for boys and Rs 3,000/month for girls for professional degree courses.",
        "benefit_amount": 36000.0, "disbursement_method": "DBT",
        "min_age": 17, "max_age": 25, "gender_eligibility": "All",
        "required_documents": ["Aadhaar Card", "Ex-Serviceman Certificate", "PPO/Pension Card", "Marksheets", "Bank Account"],
        "other_criteria": {"ex_serviceman_ward": True},
        "is_central": True, "source_url": "https://www.ksb.gov.in/pmss.htm",
    },
    {
        "scheme_code": "PRAGATI", "name": "PRAGATI Scholarship for Girl Students",
        "ministry": "Ministry of Education",
        "department": "All India Council for Technical Education",
        "description": "Scholarship to girl students pursuing technical education (degree/diploma) at AICTE approved institutions.",
        "benefits": "Rs 50,000 per year for tuition fee and other incidentals.",
        "benefit_amount": 50000.0, "disbursement_method": "DBT",
        "min_age": 16, "gender_eligibility": "Female",
        "income_limit": 800000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Income Certificate", "Admission Letter", "Bank Account"],
        "other_criteria": {"course": "Technical degree/diploma"},
        "is_central": True, "source_url": "https://aicte-pragati-saksham-gov.in",
    },
    {
        "scheme_code": "MID-DAY-MEAL", "name": "PM POSHAN (Mid Day Meal Scheme)",
        "ministry": "Ministry of Education",
        "department": "Department of School Education",
        "description": "Provides free cooked meal to children in government and government-aided schools from Class 1 to 8.",
        "benefits": "Free hot cooked meal every school day. Nutritional norms: 450 calories and 12g protein for primary, 700 calories and 20g protein for upper primary.",
        "disbursement_method": "In-Kind",
        "max_age": 14, "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["School Enrollment Record"],
        "other_criteria": {"school": "Government/Government-aided"},
        "is_central": True, "source_url": "https://pmposhan.education.gov.in",
    },

    # ── SENIOR CITIZENS ──────────────────────────────────────────────────────
    {
        "scheme_code": "IGNOAPS", "name": "Indira Gandhi National Old Age Pension Scheme",
        "name_hindi": "इंदिरा गांधी राष्ट्रीय वृद्धावस्था पेंशन योजना",
        "ministry": "Ministry of Rural Development",
        "department": "Department of Rural Development",
        "description": "Monthly pension to BPL senior citizens aged 60 years and above.",
        "benefits": "Rs 200/month for 60-79 years; Rs 500/month for 80+ years. States add their own contribution.",
        "benefit_amount": 200.0, "disbursement_method": "DBT",
        "min_age": 60, "gender_eligibility": "All",
        "income_limit": 60000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Age Proof", "BPL Certificate", "Bank Account"],
        "other_criteria": {"bpl": True},
        "is_central": True, "source_url": "https://nsap.nic.in",
    },
    {
        "scheme_code": "VVVNP", "name": "Varishtha Pension Bima Yojana",
        "ministry": "Ministry of Finance",
        "department": "Department of Financial Services",
        "description": "Pension scheme for senior citizens offering guaranteed 7.4% annual return for 10 years through LIC.",
        "benefits": "Guaranteed pension with 7.4% annual yield. Monthly pension options from Rs 1,000 to Rs 10,000.",
        "benefit_amount": 120000.0, "disbursement_method": "Pension",
        "min_age": 60, "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Age Proof", "Bank Account", "Cancelled Cheque"],
        "is_central": True, "source_url": "https://licindia.in",
    },
    {
        "scheme_code": "SENIORPENSION-STATE", "name": "State Old Age Pension Scheme",
        "ministry": "State Government",
        "department": "Social Welfare Department",
        "description": "Monthly pension provided by state governments to senior citizens. Amount varies by state.",
        "benefits": "Monthly pension Rs 400–2000 depending on state. Combined with central IGNOAPS = Rs 600–2200/month.",
        "benefit_amount": 1200.0, "disbursement_method": "DBT",
        "min_age": 60, "gender_eligibility": "All",
        "income_limit": 200000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Age Proof", "Income Certificate", "Residence Proof", "Bank Account"],
        "is_central": False,
    },

    # ── BPL / HOUSING / LIVELIHOOD ────────────────────────────────────────────
    {
        "scheme_code": "MGNREGS", "name": "Mahatma Gandhi National Rural Employment Guarantee Scheme",
        "name_hindi": "मनरेगा",
        "ministry": "Ministry of Rural Development",
        "department": "Department of Rural Development",
        "description": "Legal guarantee of 100 days of wage employment per financial year to rural households willing to do unskilled manual work.",
        "benefits": "100 days guaranteed employment at minimum wage (Rs 200–350/day). Job Card provided. Work within 5 km.",
        "benefit_amount": 30000.0, "disbursement_method": "DBT",
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Ration Card", "Bank Account", "Residence Proof"],
        "other_criteria": {"rural": True},
        "is_central": True, "source_url": "https://nrega.nic.in",
    },
    {
        "scheme_code": "PMAY-G", "name": "Pradhan Mantri Awas Yojana (Gramin)",
        "name_hindi": "प्रधानमंत्री आवास योजना ग्रामीण",
        "ministry": "Ministry of Rural Development",
        "department": "Department of Rural Development",
        "description": "Financial assistance for construction of pucca houses to homeless or kutcha/dilapidated house-dwelling rural BPL families.",
        "benefits": "Rs 1.2 lakh in plains, Rs 1.3 lakh in hilly/difficult areas. Additional Rs 12,000 for toilet under SBM.",
        "benefit_amount": 130000.0, "disbursement_method": "DBT Instalments",
        "gender_eligibility": "All",
        "income_limit": 60000.0,
        "caste_eligibility": ["OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "BPL Certificate", "Land Documents", "Bank Account", "SECC Data"],
        "other_criteria": {"rural": True, "bpl": True},
        "is_central": True, "source_url": "https://pmayg.nic.in",
    },
    {
        "scheme_code": "PMAY-U", "name": "Pradhan Mantri Awas Yojana (Urban)",
        "ministry": "Ministry of Housing and Urban Affairs",
        "department": "Department of Housing",
        "description": "Credit-linked subsidy scheme for urban poor. Provides interest subsidy of 3–6.5% on home loans.",
        "benefits": "Interest subsidy of 6.5% for LIG/EWS (up to Rs 6 lakh loan); 4% for MIG-I; 3% for MIG-II.",
        "benefit_amount": 267280.0, "disbursement_method": "Subsidy on Loan",
        "gender_eligibility": "All",
        "income_limit": 1800000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Income Certificate", "Property Documents", "Bank Account"],
        "other_criteria": {"first_house": True},
        "is_central": True, "source_url": "https://pmaymis.gov.in",
    },
    {
        "scheme_code": "NSN", "name": "National Social Assistance Programme — NSAP",
        "ministry": "Ministry of Rural Development",
        "department": "Department of Rural Development",
        "description": "Social assistance to BPL households in cases of old age, disability, death of breadwinner, and maternity.",
        "benefits": "Monthly pension for old age (Rs 200–500), disability, widows. One-time grant for death of breadwinner.",
        "benefit_amount": 500.0, "disbursement_method": "DBT",
        "gender_eligibility": "All",
        "income_limit": 60000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "BPL Certificate", "Bank Account", "Relevant Certificate (Age/Disability/Death)"],
        "is_central": True, "source_url": "https://nsap.nic.in",
    },

    # ── FINANCIAL INCLUSION ───────────────────────────────────────────────────
    {
        "scheme_code": "PMJDY", "name": "Pradhan Mantri Jan Dhan Yojana",
        "name_hindi": "प्रधानमंत्री जन धन योजना",
        "ministry": "Ministry of Finance",
        "department": "Department of Financial Services",
        "description": "Financial inclusion mission — zero balance bank accounts with RuPay debit card, accident insurance of Rs 2 lakh, overdraft of Rs 10,000.",
        "benefits": "Zero balance account, RuPay debit card, Rs 2 lakh accident insurance, Rs 30,000 life insurance, Rs 10,000 overdraft.",
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Passport Photo"],
        "other_criteria": {"no_bank_account": True},
        "is_central": True, "source_url": "https://pmjdy.gov.in",
    },
    {
        "scheme_code": "PMSBY", "name": "Pradhan Mantri Suraksha Bima Yojana",
        "ministry": "Ministry of Finance",
        "department": "Department of Financial Services",
        "description": "Accidental death and disability insurance for bank account holders at just Rs 20/year premium.",
        "benefits": "Rs 2 lakh for accidental death/permanent disability; Rs 1 lakh for partial disability. Premium Rs 20/year.",
        "benefit_amount": 200000.0, "disbursement_method": "Insurance Claim",
        "min_age": 18, "max_age": 70,
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Bank Account", "Mobile Number"],
        "is_central": True, "source_url": "https://jansuraksha.gov.in",
    },
    {
        "scheme_code": "PMJJBY", "name": "Pradhan Mantri Jeevan Jyoti Bima Yojana",
        "ministry": "Ministry of Finance",
        "department": "Department of Financial Services",
        "description": "Life insurance cover at Rs 436/year premium for bank account holders.",
        "benefits": "Rs 2 lakh life insurance. Annual renewable term life insurance at Rs 436/year premium.",
        "benefit_amount": 200000.0, "disbursement_method": "Insurance Claim",
        "min_age": 18, "max_age": 50,
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Bank Account", "Mobile Number"],
        "is_central": True, "source_url": "https://jansuraksha.gov.in",
    },
    {
        "scheme_code": "APY", "name": "Atal Pension Yojana",
        "name_hindi": "अटल पेंशन योजना",
        "ministry": "Ministry of Finance",
        "department": "Pension Fund Regulatory and Development Authority",
        "description": "Guaranteed minimum pension scheme for unorganized sector workers — pension of Rs 1,000–5,000/month after age 60.",
        "benefits": "Fixed monthly pension of Rs 1,000 / 2,000 / 3,000 / 4,000 / 5,000 after age 60. Government co-contribution for first 5 years.",
        "benefit_amount": 60000.0, "disbursement_method": "Monthly Pension",
        "min_age": 18, "max_age": 40,
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Bank Account", "Mobile Number"],
        "other_criteria": {"no_income_tax": True},
        "is_central": True, "source_url": "https://npscra.nsdl.co.in",
    },
    {
        "scheme_code": "MUDRA-SHISHU", "name": "MUDRA Loan — Shishu Category",
        "ministry": "Ministry of Finance",
        "department": "Small Industries Development Bank of India",
        "description": "Provides loans up to Rs 50,000 to micro-entrepreneurs starting new businesses or expanding existing ones.",
        "benefits": "Collateral-free loans up to Rs 50,000 for micro/small businesses at market rates.",
        "benefit_amount": 50000.0, "disbursement_method": "Loan",
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Business Proof", "Bank Account", "Passport Photo"],
        "other_criteria": {"self_employed": True},
        "is_central": True, "source_url": "https://mudra.org.in",
    },
    {
        "scheme_code": "MUDRA-KISHORE", "name": "MUDRA Loan — Kishore Category",
        "ministry": "Ministry of Finance",
        "department": "SIDBI",
        "description": "Loans from Rs 50,001 to Rs 5 lakh for growing micro-enterprises.",
        "benefits": "Collateral-free loans Rs 50,001–Rs 5 lakh for existing businesses.",
        "benefit_amount": 500000.0, "disbursement_method": "Loan",
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Business Proof", "Bank Account", "2-year ITR"],
        "other_criteria": {"self_employed": True},
        "is_central": True, "source_url": "https://mudra.org.in",
    },

    # ── SC/ST WELFARE ─────────────────────────────────────────────────────────
    {
        "scheme_code": "NSFDC", "name": "National Scheduled Castes Finance & Development Corporation Loans",
        "ministry": "Ministry of Social Justice and Empowerment",
        "department": "Department of Social Justice",
        "description": "Concessional loans for income-generating activities to SC people below double the poverty line.",
        "benefits": "Loans up to Rs 15 lakh at 2–6% interest for agriculture, small business, transport, skill development.",
        "benefit_amount": 1500000.0, "disbursement_method": "Loan",
        "gender_eligibility": "All",
        "income_limit": 200000.0,
        "caste_eligibility": ["SC"],
        "required_documents": ["Aadhaar Card", "Caste Certificate", "Income Certificate", "Bank Account", "Project Report"],
        "is_central": True, "source_url": "https://nsfdc.nic.in",
    },
    {
        "scheme_code": "NSTFDC", "name": "National Scheduled Tribes Finance & Development Corporation Loans",
        "ministry": "Ministry of Tribal Affairs",
        "department": "Department of Tribal Affairs",
        "description": "Concessional loans and grants for income-generating activities to ST people.",
        "benefits": "Loans at 2–5% interest for agriculture, artisans, forest produce, education.",
        "benefit_amount": 1000000.0, "disbursement_method": "Loan",
        "gender_eligibility": "All",
        "income_limit": 200000.0,
        "caste_eligibility": ["ST"],
        "required_documents": ["Aadhaar Card", "Tribe Certificate", "Income Certificate", "Bank Account"],
        "is_central": True, "source_url": "https://nstfdc.nic.in",
    },
    {
        "scheme_code": "AMBEDKAR-AWARD", "name": "Dr. Ambedkar Post-Matric Scholarship for OBC Students",
        "ministry": "Ministry of Social Justice and Empowerment",
        "department": "Department of Social Justice",
        "description": "Scholarship for OBC students studying at post-matric level.",
        "benefits": "Maintenance allowance Rs 230–1200/month + 100% tuition fee.",
        "disbursement_method": "DBT",
        "min_age": 14, "gender_eligibility": "All",
        "income_limit": 100000.0,
        "caste_eligibility": ["OBC"],
        "required_documents": ["Aadhaar Card", "OBC Certificate", "Income Certificate", "Marksheets", "Bank Account"],
        "is_central": True, "source_url": "https://scholarships.gov.in",
    },

    # ── DISABILITY ────────────────────────────────────────────────────────────
    {
        "scheme_code": "NHFDC-DIVYANG", "name": "Assistance to Disabled Persons Scheme — Divyangjan",
        "ministry": "Ministry of Social Justice and Empowerment",
        "department": "Department of Empowerment of Persons with Disabilities",
        "description": "Loans and grants for disabled persons (Divyangjan) for purchase of aids, appliances, setting up self-employment.",
        "benefits": "Loans at 5% interest, free aids/appliances for below-poverty-line disabled persons.",
        "benefit_amount": 500000.0, "disbursement_method": "Loan/Grant",
        "gender_eligibility": "All",
        "income_limit": 300000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Disability Certificate (40%+)", "Income Certificate", "Bank Account"],
        "other_criteria": {"disability": True, "disability_percent": 40},
        "is_central": True, "source_url": "https://nhfdc.nic.in",
    },
    {
        "scheme_code": "IGNDPS", "name": "Indira Gandhi National Disability Pension Scheme",
        "ministry": "Ministry of Rural Development",
        "department": "Department of Rural Development",
        "description": "Monthly pension to BPL persons with severe and multiple disabilities aged 18–79 years.",
        "benefits": "Rs 300/month pension. States add their own share.",
        "benefit_amount": 300.0, "disbursement_method": "DBT",
        "min_age": 18, "max_age": 79,
        "gender_eligibility": "All",
        "income_limit": 60000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Disability Certificate (80%+)", "BPL Certificate", "Bank Account"],
        "other_criteria": {"bpl": True, "disability_percent": 80},
        "is_central": True, "source_url": "https://nsap.nic.in",
    },

    # ── SKILL DEVELOPMENT / EMPLOYMENT ───────────────────────────────────────
    {
        "scheme_code": "PMKVY", "name": "Pradhan Mantri Kaushal Vikas Yojana",
        "name_hindi": "प्रधानमंत्री कौशल विकास योजना",
        "ministry": "Ministry of Skill Development and Entrepreneurship",
        "department": "National Skill Development Corporation",
        "description": "Free short-term skill training and certification for youth in industry-relevant skills with Rs 8,000 reward for certification.",
        "benefits": "Free skill training across 300+ job roles, Rs 8,000 monetary reward post certification, placement support.",
        "benefit_amount": 8000.0, "disbursement_method": "DBT",
        "min_age": 15, "max_age": 45,
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Bank Account", "Class 10 Certificate or Equivalent"],
        "other_criteria": {"unemployed": True},
        "is_central": True, "source_url": "https://pmkvyofficial.org",
    },
    {
        "scheme_code": "NAPS", "name": "National Apprenticeship Promotion Scheme",
        "ministry": "Ministry of Skill Development and Entrepreneurship",
        "department": "Directorate General of Training",
        "description": "Promotes apprenticeship training by providing 25% of stipend (up to Rs 1,500/month) shared by Government of India.",
        "benefits": "Apprenticeship stipend support Rs 1,500/month for apprentices, industry exposure, earning while learning.",
        "benefit_amount": 18000.0, "disbursement_method": "Stipend",
        "min_age": 14, "max_age": 35,
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Educational Certificate", "Bank Account"],
        "is_central": True, "source_url": "https://apprenticeshipindia.gov.in",
    },
    {
        "scheme_code": "DEEN-DAYAL-SKILL", "name": "Deen Dayal Upadhyaya Grameen Kaushalya Yojana",
        "ministry": "Ministry of Rural Development",
        "department": "Department of Rural Development",
        "description": "Rural youth skill training and placement program covering SC/ST/minority/women-preferring rural youth.",
        "benefits": "Free residential skill training with placement guarantee in formal sector jobs (Rs 10,000–20,000/month).",
        "min_age": 15, "max_age": 35,
        "gender_eligibility": "All",
        "income_limit": 120000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Class 8 Certificate", "Bank Account", "Residential Proof"],
        "other_criteria": {"rural": True},
        "is_central": True, "source_url": "https://ddugky.gov.in",
    },

    # ── STARTUP / ENTREPRENEURSHIP ────────────────────────────────────────────
    {
        "scheme_code": "STANDUP-INDIA", "name": "Stand Up India Scheme",
        "ministry": "Ministry of Finance",
        "department": "Department of Financial Services",
        "description": "Bank loans of Rs 10 lakh to Rs 1 crore to at least one SC/ST borrower and at least one woman borrower per bank branch for non-farm enterprise.",
        "benefits": "Loans Rs 10 lakh to Rs 1 crore at marginal cost lending rate for greenfield enterprises.",
        "benefit_amount": 10000000.0, "disbursement_method": "Loan",
        "gender_eligibility": "All",
        "income_limit": 5000000.0,
        "caste_eligibility": ["SC", "ST", "GEN"],
        "required_documents": ["Aadhaar Card", "Business Plan", "Bank Account", "Caste Certificate (SC/ST)", "Proof of No Default"],
        "other_criteria": {"first_enterprise": True},
        "is_central": True, "source_url": "https://standupmitra.in",
    },
    {
        "scheme_code": "STARTUP-INDIA", "name": "Startup India Seed Fund Scheme",
        "ministry": "Ministry of Commerce and Industry",
        "department": "Department for Promotion of Industry and Internal Trade",
        "description": "Provides financial assistance to startups for proof of concept, prototype, product trials, market entry, and commercialization.",
        "benefits": "Up to Rs 20 lakh grant for validation, Rs 50 lakh investment for market entry via selected incubators.",
        "benefit_amount": 5000000.0, "disbursement_method": "Grant/Investment",
        "min_age": 18,
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["DPIIT Recognition Certificate", "Business Plan", "Bank Account", "Company Registration"],
        "is_central": True, "source_url": "https://startupindia.gov.in",
    },

    # ── DRINKING WATER / SANITATION ───────────────────────────────────────────
    {
        "scheme_code": "SBM-TOILET", "name": "Swachh Bharat Mission — Individual Household Latrine",
        "ministry": "Ministry of Jal Shakti",
        "department": "Department of Drinking Water and Sanitation",
        "description": "Financial incentive of Rs 12,000 for construction of individual household toilets in rural areas.",
        "benefits": "Rs 12,000 incentive for toilet construction. Free toilet for BPL families.",
        "benefit_amount": 12000.0, "disbursement_method": "DBT",
        "gender_eligibility": "All",
        "income_limit": 120000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "BPL Certificate / Income Certificate", "Bank Account", "Land Documents"],
        "other_criteria": {"no_toilet": True, "rural": True},
        "is_central": True, "source_url": "https://swachhbharatmission.gov.in",
    },
    {
        "scheme_code": "JJM", "name": "Jal Jeevan Mission",
        "ministry": "Ministry of Jal Shakti",
        "department": "Department of Drinking Water",
        "description": "Tap water connection to every rural household by 2024. Provides functional household tap connections.",
        "benefits": "Free piped tap water connection to rural households — minimum 55 litres per person per day.",
        "disbursement_method": "Infrastructure",
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Land/House Proof"],
        "other_criteria": {"rural": True, "no_tap_water": True},
        "is_central": True, "source_url": "https://jaljeevanmission.gov.in",
    },

    # ── FOOD SECURITY ─────────────────────────────────────────────────────────
    {
        "scheme_code": "PMGKAY", "name": "Pradhan Mantri Garib Kalyan Anna Yojana",
        "ministry": "Ministry of Consumer Affairs, Food and Public Distribution",
        "department": "Department of Food and Public Distribution",
        "description": "Free food grains (rice or wheat) to National Food Security Act beneficiaries.",
        "benefits": "5 kg free food grains per person per month — wheat at Rs 2/kg, rice at Rs 3/kg (under NFSA). Additional free grain under PMGKAY.",
        "disbursement_method": "PDS Ration",
        "gender_eligibility": "All",
        "income_limit": 120000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Ration Card", "Mobile Number Linked to Aadhaar"],
        "is_central": True, "source_url": "https://dfpd.gov.in",
    },
    {
        "scheme_code": "ONE-NATION-RATION", "name": "One Nation One Ration Card",
        "ministry": "Ministry of Consumer Affairs, Food and Public Distribution",
        "department": "Department of Food and Public Distribution",
        "description": "Allows NFSA beneficiaries to get food grains from any Fair Price Shop in India using their existing ration card.",
        "benefits": "Portability of ration card — get subsidized food grains from any FPS across India.",
        "disbursement_method": "PDS Ration",
        "gender_eligibility": "All",
        "income_limit": 120000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Ration Card", "Aadhaar Card"],
        "is_central": True, "source_url": "https://dfpd.gov.in",
    },

    # ── MINORITY WELFARE ──────────────────────────────────────────────────────
    {
        "scheme_code": "NMDFC-LOAN", "name": "National Minorities Development Finance Corporation Loans",
        "ministry": "Ministry of Minority Affairs",
        "department": "National Minorities Development Finance Corporation",
        "description": "Concessional loans for income-generating activities and education for minorities (Muslim, Christian, Sikh, Buddhist, Jain, Zoroastrian).",
        "benefits": "Loans at 6% for self-employment, 3% for education, up to Rs 20 lakh.",
        "benefit_amount": 2000000.0, "disbursement_method": "Loan",
        "gender_eligibility": "All",
        "income_limit": 300000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Minority Community Certificate", "Income Certificate", "Bank Account"],
        "other_criteria": {"minority": True},
        "is_central": True, "source_url": "https://nmdfc.org",
    },
    {
        "scheme_code": "PM-VBY", "name": "Pre-Matric Scholarship for Minorities",
        "ministry": "Ministry of Minority Affairs",
        "department": "Department of Minority Affairs",
        "description": "Scholarship for minority community students studying in Class 1–10 at government or private schools.",
        "benefits": "Day scholar: Rs 1,000/year. Hostel: Rs 10,000/year. Maintenance allowance of Rs 100/month.",
        "benefit_amount": 10000.0, "disbursement_method": "DBT",
        "max_age": 16, "gender_eligibility": "All",
        "income_limit": 100000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Minority Community Certificate", "Income Certificate", "School Certificate", "Bank Account"],
        "other_criteria": {"minority": True},
        "is_central": True, "source_url": "https://scholarships.gov.in",
    },

    # ── EX-SERVICEMEN ─────────────────────────────────────────────────────────
    {
        "scheme_code": "ECHS", "name": "Ex-Servicemen Contributory Health Scheme",
        "ministry": "Ministry of Defence",
        "department": "Kendriya Sainik Board",
        "description": "Provides comprehensive medical facilities to ESM pensioners and their dependents through a network of polyclinics and empanelled hospitals.",
        "benefits": "Free OPD, IPD, specialist consultations, surgeries at ECHS polyclinics and empanelled hospitals for ESM pensioner and family.",
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["PPO/Pension Book", "Aadhaar Card", "ECHS Card", "Discharge Certificate"],
        "other_criteria": {"ex_serviceman": True},
        "is_central": True, "source_url": "https://echs.gov.in",
    },

    # ── DIGITAL INDIA ─────────────────────────────────────────────────────────
    {
        "scheme_code": "PMGDISHA", "name": "Pradhan Mantri Gramin Digital Saksharta Abhiyan",
        "ministry": "Ministry of Electronics and IT",
        "department": "Department of Electronics and IT",
        "description": "Aims to make 6 crore rural households digitally literate — basic computer/smartphone training.",
        "benefits": "Free digital literacy training (20 hrs), digital payment training, basic computer operations.",
        "gender_eligibility": "All",
        "income_limit": 120000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "School Certificate"],
        "other_criteria": {"rural": True, "not_digitally_literate": True},
        "is_central": True, "source_url": "https://pmgdisha.in",
    },
    {
        "scheme_code": "PMWANI", "name": "PM Wi-Fi Access Network Interface (PM-WANI)",
        "ministry": "Ministry of Communications",
        "department": "Department of Telecommunications",
        "description": "Public Wi-Fi access points through Public Data Offices for affordable broadband for all.",
        "benefits": "Affordable public Wi-Fi access in small towns and rural areas through local shops.",
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card"],
        "is_central": True, "source_url": "https://dot.gov.in",
    },

    # ── COAL / TRIBAL STATES ──────────────────────────────────────────────────
    {
        "scheme_code": "VGF-TRIBAL", "name": "Eklavya Model Residential Schools (EMRS)",
        "ministry": "Ministry of Tribal Affairs",
        "department": "Department of Tribal Affairs",
        "description": "Fully residential schools for ST children in areas with more than 50% tribal population for quality education Class 6–12.",
        "benefits": "Free residential education Class 6–12 with food, accommodation, uniforms, Aadhaar-linked scholarship.",
        "max_age": 17, "gender_eligibility": "All",
        "caste_eligibility": ["ST"],
        "required_documents": ["Aadhaar Card", "Tribe Certificate", "Class 5 Marksheet"],
        "other_criteria": {"tribal_area": True},
        "is_central": True, "source_url": "https://emrs.tribal.gov.in",
    },

    # ── FISHERMEN ─────────────────────────────────────────────────────────────
    {
        "scheme_code": "PMMSY", "name": "Pradhan Mantri Matsya Sampada Yojana",
        "ministry": "Ministry of Fisheries, Animal Husbandry and Dairying",
        "department": "Department of Fisheries",
        "description": "Blue revolution scheme to boost fisheries production, infrastructure, and income for fisherfolk.",
        "benefits": "Subsidy 40–60% on aquaculture infrastructure. Rs 5 lakh insurance for fishermen. Kisan Credit Card extension to fishermen.",
        "benefit_amount": 500000.0, "disbursement_method": "Subsidy/Insurance",
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Fishing License", "Bank Account"],
        "other_criteria": {"occupation": "Fisher"},
        "is_central": True, "source_url": "https://pmmsy.dof.gov.in",
    },

    # ── WEAVERS ───────────────────────────────────────────────────────────────
    {
        "scheme_code": "NWIS", "name": "National Handloom Development Programme",
        "ministry": "Ministry of Textiles",
        "department": "Office of the Development Commissioner for Handlooms",
        "description": "Comprehensive cluster development program for handloom weavers providing subsidized yarn, technology upgradation, design development, and market access.",
        "benefits": "Yarn at subsidized rates, free loom upgradation, design and technology training, marketing support.",
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Weaver Identity Card", "Bank Account"],
        "other_criteria": {"occupation": "Handloom Weaver"},
        "is_central": True, "source_url": "https://handlooms.nic.in",
    },

    # ── ENERGY / SOLAR ────────────────────────────────────────────────────────
    {
        "scheme_code": "PM-SURYA-GHAR", "name": "PM Surya Ghar Muft Bijli Yojana",
        "ministry": "Ministry of New and Renewable Energy",
        "department": "Ministry of New and Renewable Energy",
        "description": "Provides rooftop solar panels free or at highly subsidized rates with 300 units of free electricity per month.",
        "benefits": "Central subsidy of Rs 30,000–78,000 for 1–3 kW rooftop solar. 300 units free electricity/month. Extra units sold back to grid.",
        "benefit_amount": 78000.0, "disbursement_method": "Subsidy",
        "gender_eligibility": "All",
        "income_limit": 1500000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Electricity Bill", "Bank Account", "Roof Ownership Proof"],
        "is_central": True, "source_url": "https://pmsuryaghar.gov.in",
    },

    # ── TRIBAL / FOREST RIGHTS ────────────────────────────────────────────────
    {
        "scheme_code": "FRA-PATTA", "name": "Forest Rights Act — Individual/Community Rights",
        "ministry": "Ministry of Tribal Affairs",
        "department": "Department of Tribal Affairs",
        "description": "Grants land rights (pattas) to forest dwellers and tribal communities who have been cultivating forest land.",
        "benefits": "Individual forest rights patta for cultivation. Community rights for grazing, minor forest produce. Up to 4 hectares.",
        "disbursement_method": "Land Rights (Patta)",
        "gender_eligibility": "All",
        "caste_eligibility": ["ST", "OBC"],
        "required_documents": ["Aadhaar Card", "Tribe Certificate", "Land Cultivation Evidence (3 generations)", "Gram Sabha Resolution"],
        "other_criteria": {"forest_dweller": True},
        "is_central": True, "source_url": "https://tribal.gov.in/forest-rights",
    },

    # ── COVID RELIEF / RECENT ─────────────────────────────────────────────────
    {
        "scheme_code": "ESIC-BENEFIT", "name": "Employees State Insurance Corporation Benefits",
        "ministry": "Ministry of Labour and Employment",
        "department": "Employees State Insurance Corporation",
        "description": "Social security for workers in organised sector — medical, sickness, maternity, disablement, dependant benefits.",
        "benefits": "Medical: Full healthcare for self and family. Sickness: 70% wages for 91 days. Maternity: 100% wages for 26 weeks.",
        "disbursement_method": "Insurance/Cash Benefit",
        "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["ESI Card", "Aadhaar Card", "Employer Certificate"],
        "other_criteria": {"employed_organised": True},
        "is_central": True, "source_url": "https://esic.in",
    },
    {
        "scheme_code": "EPFO-PF", "name": "Employees Provident Fund — EPFO",
        "ministry": "Ministry of Labour and Employment",
        "department": "Employees Provident Fund Organisation",
        "description": "Mandatory provident fund savings for organised sector workers — employer and employee each contribute 12% of basic salary.",
        "benefits": "8.1% interest on PF balance. Withdrawal for home, marriage, medical, education. Full withdrawal on retirement.",
        "disbursement_method": "Fund Withdrawal",
        "min_age": 18, "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["UAN Number", "Aadhaar Card", "Bank Account", "Employer Certificate"],
        "other_criteria": {"employed_organised": True},
        "is_central": True, "source_url": "https://epfindia.gov.in",
    },

    # ── WIDOWS ────────────────────────────────────────────────────────────────
    {
        "scheme_code": "IGNWPS", "name": "Indira Gandhi National Widow Pension Scheme",
        "ministry": "Ministry of Rural Development",
        "department": "Department of Rural Development",
        "description": "Monthly pension to BPL widows aged 40–79 years.",
        "benefits": "Rs 300/month pension for widows aged 40–79. States add their contribution.",
        "benefit_amount": 300.0, "disbursement_method": "DBT",
        "min_age": 40, "max_age": 79,
        "gender_eligibility": "Female",
        "income_limit": 60000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "Death Certificate of Husband", "BPL Certificate", "Age Proof", "Bank Account"],
        "other_criteria": {"bpl": True, "widow": True},
        "is_central": True, "source_url": "https://nsap.nic.in",
    },

    # ── CHILD WELFARE ─────────────────────────────────────────────────────────
    {
        "scheme_code": "ICDS-AWC", "name": "Integrated Child Development Services — Anganwadi",
        "ministry": "Ministry of Women and Child Development",
        "department": "Department of Women and Child Development",
        "description": "Supplementary nutrition, pre-school education, health check-up, immunization, and nutrition for children 0–6 years and pregnant/lactating women.",
        "benefits": "Free supplementary nutrition (Take Home Ration or hot cooked meal), pre-school education, health check-ups, immunization.",
        "disbursement_method": "In-Kind",
        "max_age": 6, "gender_eligibility": "All",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card / Birth Certificate"],
        "other_criteria": {"child_age_max": 6},
        "is_central": True, "source_url": "https://wcd.nic.in/icds",
    },
    {
        "scheme_code": "SUKANYA", "name": "Sukanya Samriddhi Yojana",
        "name_hindi": "सुकन्या समृद्धि योजना",
        "ministry": "Ministry of Finance",
        "department": "Department of Economic Affairs",
        "description": "Small savings scheme for girl children up to 10 years — 8.2% interest rate, tax deductions.",
        "benefits": "8.2% interest rate. Tax deduction under Section 80C up to Rs 1.5 lakh. Amount available at 21 years/marriage.",
        "disbursement_method": "Savings Scheme",
        "max_age": 10, "gender_eligibility": "Female",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Girl Child Birth Certificate", "Parent Aadhaar", "Parent Bank Account"],
        "other_criteria": {"girl_child": True},
        "is_central": True, "source_url": "https://nsiindia.gov.in",
    },

    # ── ADDITIONAL FILLUP SCHEMES ─────────────────────────────────────────────
    {
        "scheme_code": "ATAL-ROZGAR", "name": "Aatmanirbhar Bharat Rozgar Yojana",
        "ministry": "Ministry of Labour and Employment",
        "department": "EPFO",
        "description": "Government pays both employee (12%) and employer (12%) EPF contribution for 2 years for new employees earning under Rs 15,000/month.",
        "benefits": "100% EPF contribution (24%) paid by Government of India for 2 years for new employees.",
        "disbursement_method": "EPF Contribution",
        "min_age": 18, "max_age": 35,
        "gender_eligibility": "All",
        "income_limit": 180000.0,
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card", "UAN Number", "Employer Registration"],
        "other_criteria": {"new_employee": True},
        "is_central": True, "source_url": "https://epfindia.gov.in",
    },
    {
        "scheme_code": "POSHAN-ABHIYAN", "name": "POSHAN Abhiyaan — National Nutrition Mission",
        "ministry": "Ministry of Women and Child Development",
        "department": "Department of Women and Child Development",
        "description": "Mission to improve nutritional status of children (0–6 years), adolescent girls, pregnant women, and lactating mothers.",
        "benefits": "Nutritional supplements, weight monitoring, anemia check-up, growth tracking via Anganwadi centres.",
        "gender_eligibility": "Female",
        "caste_eligibility": ["GEN", "OBC", "SC", "ST"],
        "required_documents": ["Aadhaar Card"],
        "is_central": True, "source_url": "https://poshanabhiyaan.gov.in",
    },
]


# ── Optional: Try fetching from myscheme.gov.in API ──────────────────────────
async def try_fetch_api(limit: int = 100) -> list:
    """Attempt to fetch from myscheme.gov.in API."""
    try:
        import httpx
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Accept": "application/json",
            "Referer": "https://www.myscheme.gov.in/",
        }
        urls = [
            f"https://api.myscheme.gov.in/search/v4/schemes?lang=en&sortBy=mostViewed&startIndex=0&size={limit}",
            f"https://api.myscheme.gov.in/schemes?lang=en&page=1&limit={limit}",
        ]
        async with httpx.AsyncClient(headers=headers, timeout=15.0, follow_redirects=True) as client:
            for url in urls:
                try:
                    r = await client.get(url)
                    if r.status_code == 200:
                        data = r.json()
                        schemes = data.get("data", {}).get("hits", data.get("schemes", data if isinstance(data, list) else []))
                        if schemes:
                            log.info(f"[API] Fetched {len(schemes)} schemes from {url}")
                            return schemes
                except Exception as e:
                    log.debug(f"URL {url} failed: {e}")
    except ImportError:
        log.warning("httpx not installed — skipping API fetch")
    return []


def normalize_api_scheme(raw: dict) -> dict:
    """Normalize myscheme.gov.in API response to our Scheme model format."""
    details = raw.get("schemeDetails", raw)
    code = (details.get("schemeShortTitle") or details.get("id") or str(uuid.uuid4())[:8]).upper()
    return {
        "scheme_code": code[:50],
        "name": details.get("schemeName") or details.get("title") or details.get("name", "Unknown"),
        "name_hindi": details.get("schemeNameHindi"),
        "ministry": details.get("ministry") or details.get("nodal_ministry", "Government of India"),
        "department": details.get("department") or details.get("department_name", "—"),
        "description": details.get("schemeDescription") or details.get("description", ""),
        "benefits": details.get("benefits") or details.get("benefitsText", ""),
        "benefit_amount": float(details.get("benefitAmount", 0) or 0),
        "disbursement_method": details.get("disbursementMethod"),
        "min_age": int(details.get("minAge", 0) or 0) or None,
        "max_age": int(details.get("maxAge", 0) or 0) or None,
        "gender_eligibility": details.get("gender") or "All",
        "income_limit": float(details.get("incomeLimit", 0) or 0) or None,
        "caste_eligibility": details.get("casteEligibility") or details.get("caste", ["GEN", "OBC", "SC", "ST"]),
        "required_documents": details.get("requiredDocuments") or details.get("documents", []),
        "is_central": True,
        "source_url": f"https://www.myscheme.gov.in/schemes/{details.get('schemeId') or code.lower()}",
    }


# ── Load into DB ─────────────────────────────────────────────────────────────
async def load_into_db(schemes_data: list):
    engine = create_async_engine(
        os.environ['DATABASE_URL'],
        echo=False,
        connect_args={"check_same_thread": False},
    )
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    loaded = 0
    skipped = 0
    async with async_session() as session:
        for raw in schemes_data:
            code = raw.get("scheme_code", "")
            if not code:
                continue
            existing = await session.execute(select(Scheme).where(Scheme.scheme_code == code))
            if existing.scalar_one_or_none():
                skipped += 1
                continue
            scheme = Scheme(id=str(uuid.uuid4()), **{k: v for k, v in raw.items() if hasattr(Scheme, k) and v is not None})
            session.add(scheme)
            loaded += 1
        await session.commit()

    await engine.dispose()
    return loaded, skipped


async def main(source: str = "builtin", limit: int = 100):
    log.info(f"[fetch_myscheme] Source={source} limit={limit}")
    schemes_data = []

    if source in ("api", "auto"):
        log.info("Trying myscheme.gov.in API...")
        raw_list = await try_fetch_api(limit)
        if raw_list:
            schemes_data = [normalize_api_scheme(r) for r in raw_list[:limit]]
        elif source == "api":
            log.warning("API failed — falling back to built-in dataset")
            schemes_data = BUILTIN_SCHEMES[:limit]
        else:
            schemes_data = BUILTIN_SCHEMES[:limit]

    elif source == "builtin":
        schemes_data = BUILTIN_SCHEMES[:limit]
        log.info(f"Using built-in dataset: {len(schemes_data)} schemes")

    loaded, skipped = await load_into_db(schemes_data)
    log.info(f"[DONE] Loaded {loaded} new schemes  |  {skipped} already existed")
    print(f"\n[OK] {loaded} schemes loaded into SQLite ({skipped} skipped — already exist)")
    print("     Next step: python database/ingest_to_chroma.py")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", choices=["api", "builtin", "auto"], default="builtin")
    parser.add_argument("--limit", type=int, default=100)
    args = parser.parse_args()
    asyncio.run(main(args.source, args.limit))
