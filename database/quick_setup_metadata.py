"""
Simple script to add scheme_metadata column to existing database
This works with the running backend's database
"""

import sqlite3
import json
import os

# Database path (adjust if needed)
DB_PATH = os.path.join(os.path.dirname(__file__), "..", "app.db")

# Check if db exists
if not os.path.exists(DB_PATH):
    print(f"❌ Database not found at: {DB_PATH}")
    print("Looking for alternatives...")
    # Try alternate paths
    alt_paths = [
        "app.db",
        "../app.db",
        "../../app.db",
        "yojana.db",
        "../yojana.db"
    ]
    for alt_path in alt_paths:
        if os.path.exists(alt_path):
            DB_PATH = alt_path
            print(f"✅ Found database at: {DB_PATH}")
            break
    else:
        print("❌ Could not find database file")
        exit(1)

# Connect to database
conn = sqlite3.connect(DB_PATH)
cursor = conn.cursor()

print("=" * 80)
print("🚀 Adding scheme_metadata column to schemes table")
print("=" * 80)

try:
    # Check if column already exists
    cursor.execute("PRAGMA table_info(schemes)")
    columns = [col[1] for col in cursor.fetchall()]
    
    if 'scheme_metadata' in columns:
        print("✅ Column 'scheme_metadata' already exists")
    else:
        # Add the column
        cursor.execute("ALTER TABLE schemes ADD COLUMN scheme_metadata JSON")
        conn.commit()
        print("✅ Added 'scheme_metadata' column")
    
    # Sample metadata for testing
    education_metadata = {
        "category": "education",
        "custom_fields": [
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
                "id": "institution_name",
                "type": "text",
                "label": "Institution Name",
                "required": True,
                "placeholder": "Enter your school/college name"
            }
        ],
        "required_documents": [
            {
                "id": "marksheet",
                "label": "Latest Marksheet",
                "description": "Marks obtained in last examination",
                "mandatory": True,
                "formats": ["pdf", "jpg"]
            }
        ]
    }
    
    # Update one scheme for testing (find any scheme)
    cursor.execute("SELECT id, name FROM schemes LIMIT 1")
    scheme = cursor.fetchone()
    
    if scheme:
        scheme_id, scheme_name = scheme
        cursor.execute(
            "UPDATE schemes SET scheme_metadata = ? WHERE id = ?",
            (json.dumps(education_metadata), scheme_id)
        )
        conn.commit()
        print(f"✅ Updated scheme '{scheme_name}' with sample metadata")
        print(f"   Scheme ID: {scheme_id}")
        print("\n📝 You can now test the dynamic form with this scheme!")
    else:
        print("⚠️  No schemes found in database")
    
    print("\n" + "=" * 80)
    print("✅ Setup complete!")
    print("=" * 80)
    print("\nNext steps:")
    print("1. Restart the backend server if running")
    print("2. Visit: http://localhost:3000/citizen/applications/new")
    print(f"3. Select the scheme: {scheme_name if scheme else 'Any scheme'}")
    print("4. You should see dynamic form fields!")
    
except sqlite3.Error as e:
    print(f"❌ Database error: {e}")
    conn.rollback()
finally:
    conn.close()
