import sqlite3
import json
from pathlib import Path

# Check database
db_path = Path("../backend/yojanatracker.db")
print(f"Checking: {db_path.absolute()}")
print(f"Exists: {db_path.exists()}")

if db_path.exists():
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    # List tables
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
    tables = [row[0] for row in cursor.fetchall()]
    print(f"\nTables: {tables}")
    
    if 'schemes' in tables:
        # Check columns
        cursor.execute("PRAGMA table_info(schemes)")
        columns = [(row[1], row[2]) for row in cursor.fetchall()]
        print(f"\nScheme columns ({len(columns)} total):")
        for col_name, col_type in columns:
            print(f"  - {col_name}: {col_type}")
        
        # Check if scheme_metadata exists
        has_metadata = any(col[0] == 'scheme_metadata' for col in columns)
        print(f"\nscheme_metadata column exists: {has_metadata}")
        
        # Count schemes
        cursor.execute("SELECT COUNT(*) FROM schemes")
        total = cursor.fetchone()[0]
        print(f"Total schemes: {total}")
        
        # Check for schemes with metadata
        cursor.execute("SELECT COUNT(*) FROM schemes WHERE scheme_metadata IS NOT NULL")
        with_meta = cursor.fetchone()[0]
        print(f"Schemes with metadata: {with_meta}")
        
        # Show a sample
        if with_meta > 0:
            cursor.execute("SELECT id, name, scheme_metadata FROM schemes WHERE scheme_metadata IS NOT NULL LIMIT 1")
            row = cursor.fetchone()
            if row:
                print(f"\nSample scheme with metadata:")
                print(f"  ID: {row[0]}")
                print(f"  Name: {row[1]}")
                meta = json.loads(row[2])
                print(f"  Category: {meta.get('category')}")
                print(f"  Custom fields: {len(meta.get('custom_fields', []))}")
                print(f"  Required docs: {len(meta.get('required_documents', []))}")
    
    conn.close()
else:
    print("Database not found!")
