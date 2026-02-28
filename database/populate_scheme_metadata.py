"""
Script to populate scheme_metadata for various schemes with custom form fields
Run this after adding the scheme_metadata column
"""

import asyncio
import sys
from pathlib import Path

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import select, update
from backend.models import Scheme
from backend.config import settings

# Metadata templates for different scheme types
SCHEME_METADATA_TEMPLATES = {
    # Student Scholarship Schemes
    "SCHOLARSHIP": {
        "category": "education",
        "custom_fields": [
            {
                "id": "education_level",
                "type": "select",
                "label": "Education Level",
                "required": True,
                "options": ["10th", "12th", "Undergraduate", "Postgraduate", "PhD"],
                "hint": "Current level of education"
            },
            {
                "id": "institution_name",
                "type": "text",
                "label": "Institution Name",
                "required": True,
                "placeholder": "Enter your school/college name",
                "hint": "Name of institution where you are enrolled"
            },
            {
                "id": "course_name",
                "type": "text",
                "label": "Course/Stream",
                "required": True,
                "placeholder": "e.g., B.Tech Computer Science",
                "hint": "Your current course or stream"
            },
            {
                "id": "marks_percentage",
                "type": "number",
                "label": "Marks/Percentage in Last Exam",
                "required": True,
                "min": 0,
                "max": 100,
                "placeholder": "Enter percentage",
                "hint": "Your percentage in the last qualifying examination"
            },
            {
                "id": "cgpa",
                "type": "number",
                "label": "CGPA (if applicable)",
                "required": False,
                "min": 0,
                "max": 10,
                "step": 0.01,
                "placeholder": "Enter CGPA",
                "hint": "Your current CGPA"
            },
            {
                "id": "year_of_study",
                "type": "number",
                "label": "Year of Study",
                "required": True,
                "min": 1,
                "max": 7,
                "placeholder": "1, 2, 3, etc.",
                "hint": "Current year of study"
            },
            {
                "id": "enrollment_number",
                "type": "text",
                "label": "Enrollment/Roll Number",
                "required": True,
                "placeholder": "Your enrollment number",
                "hint": "Official enrollment or roll number"
            },
            {
                "id": "tuition_fee",
                "type": "number",
                "label": "Annual Tuition Fee (₹)",
                "required": True,
                "min": 0,
                "placeholder": "Enter amount in rupees",
                "hint": "Annual tuition fee of your course"
            }
        ],
        "required_documents": [
            {
                "id": "marksheet",
                "label": "Latest Marksheet/Grade Card",
                "description": "Marks obtained in last examination",
                "mandatory": True,
                "formats": ["pdf", "jpg", "png"]
            },
            {
                "id": "fee_receipt",
                "label": "Fee Receipt/Admission Letter",
                "description": "Proof of enrollment and fee structure",
                "mandatory": True,
                "formats": ["pdf", "jpg", "png"]
            },
            {
                "id": "bonafide_certificate",
                "label": "Bonafide Certificate",
                "description": "Certificate from institution",
                "mandatory": True,
                "formats": ["pdf", "jpg", "png"]
            },
            {
                "id": "income_certificate",
                "label": "Income Certificate",
                "description": "Family income certificate from competent authority",
                "mandatory": True,
                "formats": ["pdf"]
            },
            {
                "id": "caste_certificate",
                "label": "Caste Certificate (if applicable)",
                "description": "For SC/ST/OBC categories",
                "mandatory": False,
                "formats": ["pdf"]
            }
        ]
    },
    
    # Agricultural Schemes (e.g., PM-KISAN)
    "AGRICULTURE": {
        "category": "agriculture",
        "custom_fields": [
            {
                "id": "total_land_area",
                "type": "number",
                "label": "Total Land Area (in acres)",
                "required": True,
                "min": 0,
                "step": 0.01,
                "placeholder": "Enter land area",
                "hint": "Total agricultural land owned"
            },
            {
                "id": "land_survey_number",
                "type": "text",
                "label": "Land Survey Number",
                "required": True,
                "placeholder": "Enter survey number",
                "hint": "Official survey number from land records"
            },
            {
                "id": "land_location",
                "type": "text",
                "label": "Land Location (Village)",
                "required": True,
                "placeholder": "Village name",
                "hint": "Village where land is located"
            },
            {
                "id": "crop_type",
                "type": "select",
                "label": "Primary Crop Cultivated",
                "required": True,
                "options": ["Rice", "Wheat", "Cotton", "Sugarcane", "Vegetables", "Fruits", "Pulses", "Other"],
                "hint": "Main crop you cultivate"
            },
            {
                "id": "irrigation_type",
                "type": "select",
                "label": "Type of Irrigation",
                "required": False,
                "options": ["Rainfed", "Drip Irrigation", "Canal", "Borewell", "Mixed"],
                "hint": "Primary source of irrigation"
            },
            {
                "id": "farmer_category",
                "type": "select",
                "label": "Farmer Category",
                "required": True,
                "options": ["Marginal Farmer (< 1 hectare)", "Small Farmer (1-2 hectares)", "Medium Farmer (2-4 hectares)", "Large Farmer (> 4 hectares)"],
                "hint": "Category based on land holding"
            }
        ],
        "required_documents": [
            {
                "id": "land_ownership_proof",
                "label": "Land Ownership Document",
                "description": "7/12 extract, patta, or land revenue records",
                "mandatory": True,
                "formats": ["pdf", "jpg", "png"]
            },
            {
                "id": "aadhaar",
                "label": "Aadhaar Card",
                "description": "Aadhaar card of the farmer",
                "mandatory": True,
                "formats": ["pdf", "jpg", "png"]
            },
            {
                "id": "bank_passbook",
                "label": "Bank Passbook",
                "description": "First page showing account details",
                "mandatory": True,
                "formats": ["pdf", "jpg", "png"]
            }
        ]
    },
    
    # Women Welfare Schemes
    "WOMEN_WELFARE": {
        "category": "women_welfare",
        "custom_fields": [
            {
                "id": "marital_status",
                "type": "select",
                "label": "Marital Status",
                "required": True,
                "options": ["Single", "Married", "Divorced", "Widowed"],
                "hint": "Current marital status"
            },
            {
                "id": "number_of_children",
                "type": "number",
                "label": "Number of Children",
                "required": False,
                "min": 0,
                "max": 20,
                "placeholder": "Enter number",
                "hint": "Total number of children"
            },
            {
                "id": "employment_status",
                "type": "select",
                "label": "Employment Status",
                "required": True,
                "options": ["Unemployed", "Self-employed", "Employed (Private)", "Employed (Government)", "Homemaker"],
                "hint": "Current employment status"
            },
            {
                "id": "skill_training_interest",
                "type": "multiselect",
                "label": "Skill Training Interest",
                "required": False,
                "options": ["Tailoring", "Beauty & Wellness", "Computer Skills", "Handicrafts", "Agriculture", "Food Processing", "Other"],
                "hint": "Skills you want to learn"
            },
            {
                "id": "bpl_card_holder",
                "type": "select",
                "label": "BPL Card Holder",
                "required": True,
                "options": ["Yes", "No"],
                "hint": "Do you have a Below Poverty Line card?"
            }
        ],
        "required_documents": [
            {
                "id": "identity_proof",
                "label": "Identity Proof",
                "description": "Aadhaar, PAN, or Voter ID",
                "mandatory": True,
                "formats": ["pdf", "jpg", "png"]
            },
            {
                "id": "age_proof",
                "label": "Age Proof",
                "description": "Birth certificate, school certificate, or Aadhaar",
                "mandatory": True,
                "formats": ["pdf", "jpg", "png"]
            },
            {
                "id": "income_certificate",
                "label": "Income Certificate",
                "description": "Family income certificate",
                "mandatory": True,
                "formats": ["pdf"]
            },
            {
                "id": "bpl_card",
                "label": "BPL Card (if applicable)",
                "description": "Below Poverty Line ration card",
                "mandatory": False,
                "formats": ["pdf", "jpg", "png"]
            }
        ]
    },
    
    # Housing Schemes (e.g., Pradhan Mantri Awas Yojana)
    "HOUSING": {
        "category": "housing",
        "custom_fields": [
            {
                "id": "own_house",
                "type": "select",
                "label": "Do you currently own a house?",
                "required": True,
                "options": ["Yes, pucca house", "Yes, kutcha house", "No, living in rented", "No, homeless"],
                "hint": "Current housing status"
            },
            {
                "id": "house_plot_available",
                "type": "select",
                "label": "Do you have a plot for construction?",
                "required": True,
                "options": ["Yes", "No"],
                "hint": "Availability of land for house construction"
            },
            {
                "id": "plot_area",
                "type": "number",
                "label": "Plot Area (in sq. meters)",
                "required": False,
                "min": 0,
                "placeholder": "Enter area",
                "hint": "Area of the plot (if available)"
            },
            {
                "id": "purpose",
                "type": "select",
                "label": "Purpose of Assistance",
                "required": True,
                "options": ["New House Construction", "House Extension", "House Repair", "Purchase of House"],
                "hint": "What do you need assistance for?"
            },
            {
                "id": "location_type",
                "type": "select",
                "label": "Location Type",
                "required": True,
                "options": ["Urban", "Rural"],
                "hint": "Whether the house is in urban or rural area"
            },
            {
                "id": "previous_scheme_beneficiary",
                "type": "select",
                "label": "Previously availed housing scheme?",
                "required": True,
                "options": ["Yes", "No"],
                "hint": "Have you benefited from any government housing scheme before?"
            }
        ],
        "required_documents": [
            {
                "id": "identity_proof",
                "label": "Identity Proof",
                "description": "Aadhaar card mandatory",
                "mandatory": True,
                "formats": ["pdf", "jpg", "png"]
            },
            {
                "id": "income_certificate",
                "label": "Income Certificate",
                "description": "Family income certificate",
                "mandatory": True,
                "formats": ["pdf"]
            },
            {
                "id": "property_documents",
                "label": "Property/Plot Documents",
                "description": "Land ownership or rental agreement documents",
                "mandatory": False,
                "formats": ["pdf"]
            },
            {
                "id": "no_house_certificate",
                "label": "No House Certificate",
                "description": "Certificate stating no house owned anywhere in India",
                "mandatory": True,
                "formats": ["pdf"]
            }
        ]
    },
    
    # Senior Citizen Pension Schemes
    "PENSION": {
        "category": "pension",
        "custom_fields": [
            {
                "id": "age",
                "type": "number",
                "label": "Age (years)",
                "required": True,
                "min": 18,
                "max": 120,
                "placeholder": "Your age",
                "hint": "Current age in years"
            },
            {
                "id": "currently_employed",
                "type": "select",
                "label": "Currently Employed?",
                "required": True,
                "options": ["Yes", "No"],
                "hint": "Are you currently working?"
            },
            {
                "id": "receiving_other_pension",
                "type": "select",
                "label": "Receiving any other pension?",
                "required": True,
                "options": ["Yes", "No"],
                "hint": "Are you already receiving pension from government or private sector?"
            },
            {
                "id": "disability_status",
                "type": "select",
                "label": "Disability Status",
                "required": False,
                "options": ["None", "Physical Disability", "Visual Impairment", "Hearing Impairment", "Multiple Disabilities"],
                "hint": "Any disability (if applicable)"
            },
            {
                "id": "living_arrangement",
                "type": "select",
                "label": "Living Arrangement",
                "required": True,
                "options": ["With family", "Alone", "Old age home", "With spouse only"],
                "hint": "Current living situation"
            }
        ],
        "required_documents": [
            {
                "id": "age_proof",
                "label": "Age Proof",
                "description": "Birth certificate, Aadhaar, or school leaving certificate",
                "mandatory": True,
                "formats": ["pdf", "jpg", "png"]
            },
            {
                "id": "identity_proof",
                "label": "Identity Proof",
                "description": "Aadhaar card",
                "mandatory": True,
                "formats": ["pdf", "jpg", "png"]
            },
            {
                "id": "income_certificate",
                "label": "Income Certificate",
                "description": "Income certificate from competent authority",
                "mandatory": True,
                "formats": ["pdf"]
            },
            {
                "id": "bank_passbook",
                "label": "Bank Passbook",
                "description": "Bank account details page",
                "mandatory": True,
                "formats": ["pdf", "jpg", "png"]
            },
            {
                "id": "disability_certificate",
                "label": "Disability Certificate (if applicable)",
                "description": "Certificate from medical board",
                "mandatory": False,
                "formats": ["pdf"]
            }
        ]
    },
    
    # Default/Generic scheme (for schemes without specific metadata)
    "GENERIC": {
        "category": "general",
        "custom_fields": [
            {
                "id": "applicant_category",
                "type": "select",
                "label": "Applicant Category",
                "required": True,
                "options": ["Individual", "Family", "Group", "Organization"],
                "hint": "Type of applicant"
            },
            {
                "id": "purpose",
                "type": "textarea",
                "label": "Purpose of Application",
                "required": True,
                "placeholder": "Describe the purpose...",
                "hint": "Explain why you are applying for this scheme",
                "rows": 4
            },
            {
                "id": "previous_beneficiary",
                "type": "select",
                "label": "Previously benefited from this scheme?",
                "required": True,
                "options": ["Yes", "No"],
                "hint": "Have you received benefits from this scheme before?"
            }
        ],
        "required_documents": [
            {
                "id": "identity_proof",
                "label": "Identity Proof",
                "description": "Aadhaar, PAN, Voter ID, or Passport",
                "mandatory": True,
                "formats": ["pdf", "jpg", "png"]
            },
            {
                "id": "address_proof",
                "label": "Address Proof",
                "description": "Utility bill, ration card, or rental agreement",
                "mandatory": True,
                "formats": ["pdf", "jpg", "png"]
            },
            {
                "id": "income_certificate",
                "label": "Income Certificate",
                "description": "Income certificate from competent authority",
                "mandatory": False,
                "formats": ["pdf"]
            }
        ]
    }
}

# Mapping of scheme keywords to metadata templates
SCHEME_KEYWORD_MAPPING = {
    "scholarship": "SCHOLARSHIP",
    "education": "SCHOLARSHIP",
    "student": "SCHOLARSHIP",
    "kisan": "AGRICULTURE",
    "farmer": "AGRICULTURE",
    "agriculture": "AGRICULTURE",
    "krishi": "AGRICULTURE",
    "women": "WOMEN_WELFARE",
    "mahila": "WOMEN_WELFARE",
    "beti": "WOMEN_WELFARE",
    "awas": "HOUSING",
    "housing": "HOUSING",
    "home": "HOUSING",
    "pension": "PENSION",
    "senior": "PENSION",
    "old age": "PENSION",
    "vridha": "PENSION",
}


async def populate_scheme_metadata():
    """Populate scheme_metadata for all schemes based on their type"""
    
    # Create async engine
    engine = create_async_engine(settings.DATABASE_URL, echo=False)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    
    async with async_session() as session:
        # Fetch all schemes
        result = await session.execute(select(Scheme))
        schemes = result.scalars().all()
        
        print(f"\n📋 Found {len(schemes)} schemes to process\n")
        
        updated_count = 0
        for scheme in schemes:
            # Determine scheme type based on keywords in name/description
            scheme_text = f"{scheme.name} {scheme.description or ''}".lower()
            
            metadata_type = "GENERIC"
            for keyword, template_type in SCHEME_KEYWORD_MAPPING.items():
                if keyword in scheme_text:
                    metadata_type = template_type
                    break
            
            # Get metadata template
            metadata = SCHEME_METADATA_TEMPLATES[metadata_type].copy()
            
            # Update scheme
            await session.execute(
                update(Scheme)
                .where(Scheme.id == scheme.id)
                .values(scheme_metadata=metadata)
            )
            
            print(f"✅ {scheme.name[:50]:<50} → {metadata_type}")
            updated_count += 1
        
        await session.commit()
        print(f"\n✅ Successfully updated {updated_count} schemes with metadata\n")


if __name__ == "__main__":
    print("=" * 80)
    print("🚀 Starting Scheme Metadata Population")
    print("=" * 80)
    
    asyncio.run(populate_scheme_metadata())
    
    print("\n✅ Metadata population complete!")
    print("💡 Schemes now have dynamic form fields based on their category")
