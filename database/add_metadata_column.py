"""
Simple script to add scheme_metadata column to existing database
and populate with sample data for testing
"""
import sqlite3
import json
import os
from pathlib import Path

# Sample metadata for education/scholarship schemes
SCHOLARSHIP_METADATA = {
    "category": "education",
    "custom_fields": [
        {
            "id": "marks_percentage",
            "type": "number",
            "label": "Marks/Percentage Obtained",
            "required": True,
            "min": 0,
            "max": 100,
            "hint": "Enter your marks in percentage (0-100)"
        },
        {
            "id": "institution_name",
            "type": "text",
            "label": "Name of Institution/School/College",
            "required": True,
            "hint": "Full name of your educational institution"
        },
        {
            "id": "course_name",
            "type": "text",
            "label": "Course/Class",
            "required": True,
            "hint": "e.g., B.Tech Computer Science, Class 10th"
        },
        {
            "id": "cgpa",
            "type": "number",
            "label": "CGPA (if applicable)",
            "required": False,
            "min": 0,
            "max": 10,
            "hint": "Enter CGPA out of 10"
        },
        {
            "id": "year_of_study",
            "type": "number",
            "label": "Year/Semester",
            "required": False,
            "min": 1,
            "max": 7,
            "hint": "Current year or semester of study"
        },
        {
            "id": "enrollment_number",
            "type": "text",
            "label": "Enrollment/Roll Number",
            "required": True,
            "hint": "Your unique student identification number"
        },
        {
            "id": "tuition_fee",
            "type": "number",
            "label": "Annual Tuition Fee (₹)",
            "required": False,
            "min": 0,
            "hint": "Total fee amount per year"
        }
    ],
    "required_documents": [
        {
            "id": "marksheet",
            "label": "Latest Marksheet/Report Card",
            "mandatory": True,
            "formats": ["pdf", "jpg", "png"],
            "maxSize": "5MB"
        },
        {
            "id": "fee_receipt",
            "label": "Fee Receipt/Structure",
            "mandatory": True,
            "formats": ["pdf", "jpg"],
            "maxSize": "2MB"
        },
        {
            "id": "bonafide",
            "label": "Bonafide Certificate",
            "mandatory": True,
            "formats": ["pdf"],
            "maxSize": "2MB"
        },
        {
            "id": "income_cert",
            "label": "Income Certificate",
            "mandatory": True,
            "formats": ["pdf"],
            "maxSize": "2MB"
        },
        {
            "id": "caste_cert",
            "label": "Caste Certificate (if applicable)",
            "mandatory": False,
            "formats": ["pdf"],
            "maxSize": "2MB"
        }
    ]
}

def find_database():
    """Find the database file"""
    possible_paths = [
        Path("../backend/yojanatracker.db"),
        Path("./yojanatracker.db"),
        Path("../yojanatracker.db"),
        Path("../../backend/yojanatracker.db"),
    ]
    
    for path in possible_paths:
        if path.exists():
            return path.resolve()
    
    return None

def add_metadata_column(db_path):
    """Add scheme_metadata column if it doesn't exist"""
    print(f"\n📂 Using database: {db_path}")
    
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    try:
        # Check if column exists
        cursor.execute("PRAGMA table_info(schemes)")
        columns = [row[1] for row in cursor.fetchall()]
        
        if 'scheme_metadata' in columns:
            print("✅ Column 'scheme_metadata' already exists")
        else:
            print("➕ Adding 'scheme_metadata' column...")
            cursor.execute("ALTER TABLE schemes ADD COLUMN scheme_metadata TEXT")
            conn.commit()
            print("✅ Column added successfully!")
        
        # Get total schemes
        cursor.execute("SELECT COUNT(*) FROM schemes")
        total = cursor.fetchone()[0]
        print(f"📊 Total schemes in database: {total}")
        
        # Get schemes with metadata
        cursor.execute("SELECT COUNT(*) FROM schemes WHERE scheme_metadata IS NOT NULL")
        with_metadata = cursor.fetchone()[0]
        print(f"📝 Schemes with metadata: {with_metadata}")
        
        # Find a scholarship/education scheme to update
        cursor.execute("""
            SELECT id, scheme_code, name 
            FROM schemes 
            WHERE (
                name LIKE '%scholarship%' 
                OR name LIKE '%education%' 
                OR name LIKE '%student%'
                OR scheme_code LIKE '%NSP%'
                OR scheme_code LIKE '%SCHOLARSHIP%'
            )
            LIMIT 5
        """)
        
        education_schemes = cursor.fetchall()
        
        if education_schemes:
            print(f"\n🎓 Found {len(education_schemes)} education/scholarship schemes:")
            for scheme in education_schemes:
                print(f"   - {scheme[1]}: {scheme[2]}")
            
            # Update the first one with metadata
            scheme_id = education_schemes[0][0]
            metadata_json = json.dumps(SCHOLARSHIP_METADATA)
            
            cursor.execute("""
                UPDATE schemes 
                SET scheme_metadata = ? 
                WHERE id = ?
            """, (metadata_json, scheme_id))
            
            conn.commit()
            
            print(f"\n✨ Updated scheme '{education_schemes[0][2]}' with dynamic form metadata!")
            print(f"   Scheme ID: {scheme_id}")
            print(f"   Scheme Code: {education_schemes[0][1]}")
            print(f"\n📋 This scheme now has:")
            print(f"   - {len(SCHOLARSHIP_METADATA['custom_fields'])} custom form fields")
            print(f"   - {len(SCHOLARSHIP_METADATA['required_documents'])} required documents")
            print("\n   Custom Fields:")
            for field in SCHOLARSHIP_METADATA['custom_fields']:
                req = "✓ Required" if field['required'] else "○ Optional"
                print(f"      • {field['label']} ({field['type']}) - {req}")
        else:
            print("\n⚠️  No education/scholarship schemes found")
            print("   You can manually add metadata to any scheme later")
        
        conn.close()
        
        print("\n" + "="*60)
        print("✅ SETUP COMPLETE!")
        print("="*60)
        print("\nNext steps:")
        print("1. Restart the backend server to pick up schema changes")
        print("2. Go to: http://localhost:3000/citizen/applications/new")
        print("3. Select the scholarship scheme listed above")
        print("4. You should see dynamic form fields! 🎉")
        print("\nThe form will show:")
        print("  • Marks/Percentage field")
        print("  • Institution Name")
        print("  • Course Name")
        print("  • CGPA (optional)")
        print("  • Year of Study")
        print("  • Enrollment Number")
        print("  • Required documents list")
        
        return True
        
    except Exception as e:
        print(f"\n❌ Error: {e}")
        conn.rollback()
        conn.close()
        return False

if __name__ == "__main__":
    print("="*60)
    print("🚀 Adding Dynamic Forms Metadata to Database")
    print("="*60)
    
    db_path = find_database()
    
    if not db_path:
        print("❌ Could not find database file!")
        print("\nSearched in:")
        print("  - ../backend/yojanatracker.db")
        print("  - ./yojanatracker.db")
        print("  - ../yojanatracker.db")
        print("\nPlease verify the database path or run seed.py first")
        exit(1)
    
    success = add_metadata_column(db_path)
    
    if not success:
        exit(1)
