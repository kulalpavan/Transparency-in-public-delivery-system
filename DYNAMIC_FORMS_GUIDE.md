# Dynamic Scheme Forms - Implementation Guide

## 🎯 Overview

The Yojana Tracker now supports **metadata-driven dynamic forms** for different government schemes. Each scheme can have its own custom form fields, validation rules, and document requirements.

## 🏗️ Architecture

### Backend Components

1. **Database Schema**
   - `schemes.scheme_metadata` (JSON): Stores custom field definitions and document requirements
   - `applications.form_data` (JSON): Stores citizen-submitted form data

2. **Metadata Structure** (`scheme_metadata` JSON format)
   ```json
   {
     "category": "education",
     "custom_fields": [
       {
         "id": "marks_percentage",
         "type": "number",
         "label": "Marks/Percentage in Last Exam",
         "required": true,
         "min": 0,
         "max": 100,
         "hint": "Your percentage in the last qualifying examination"
       }
     ],
     "required_documents": [
       {
         "id": "marksheet",
         "label": "Latest Marksheet/Grade Card",
         "description": "Marks obtained in last examination",
         "mandatory": true,
         "formats": ["pdf", "jpg", "png"]
       }
     ]
   }
   ```

3. **Supported Field Types**
   - `text`: Single-line text input
   - `number`: Numeric input with min/max validation
   - `select`: Dropdown selection
   - `multiselect`: Multiple checkbox selections
   - `textarea`: Multi-line text input
   - `date`: Date picker

### Frontend Components

1. **DynamicFormGenerator.tsx**
   - Renders form fields based on scheme metadata
   - Real-time validation with error messages
   - Displays required documents list
   - Handles multiselect, dropdowns, number ranges, etc.

2. **FormDataDisplay.tsx**
   - Displays submitted form data in a readable format
   - Shows field labels from metadata
   - Formats values based on field type

## 📋 Pre-defined Scheme Templates

The system includes 6 pre-configured templates:

### 1. **SCHOLARSHIP** (Education Schemes)
**Fields:**
- Education Level (10th, 12th, UG, PG, PhD)
- Institution Name
- Course/Stream
- Marks/Percentage
- CGPA (optional)
- Year of Study
- Enrollment Number
- Annual Tuition Fee

**Documents:**
- Marksheet/Grade Card
- Fee Receipt/Admission Letter
- Bonafide Certificate
- Income Certificate
- Caste Certificate (optional)

**Example Schemes:** NSP, PMSS, Post-Matric Scholarships

---

### 2. **AGRICULTURE** (Farmer Schemes)
**Fields:**
- Total Land Area (acres)
- Land Survey Number
- Land Location (Village)
- Primary Crop Cultivated
- Type of Irrigation
- Farmer Category (Marginal/Small/Medium/Large)

**Documents:**
- Land Ownership Document (7/12, Patta)
- Aadhaar Card
- Bank Passbook

**Example Schemes:** PM-KISAN, Crop Insurance

---

### 3. **WOMEN_WELFARE**
**Fields:**
- Marital Status
- Number of Children
- Employment Status
- Skill Training Interest (multiselect)
- BPL Card Holder

**Documents:**
- Identity Proof
- Age Proof
- Income Certificate
- BPL Card (if applicable)

**Example Schemes:** Mahila Samridhi Yojana, Beti Bachao Beti Padhao

---

### 4. **HOUSING**
**Fields:**
- Current House Ownership Status
- Plot Availability
- Plot Area
- Purpose of Assistance (New/Extension/Repair)
- Location Type (Urban/Rural)
- Previous Scheme Beneficiary

**Documents:**
- Identity Proof (Aadhaar)
- Income Certificate
- Property/Plot Documents
- No House Certificate

**Example Schemes:** PM Awas Yojana, Indira Awas Yojana

---

### 5. **PENSION** (Senior Citizen/Disability)
**Fields:**
- Age
- Currently Employed (Yes/No)
- Receiving Other Pension
- Disability Status (optional)
- Living Arrangement

**Documents:**
- Age Proof
- Identity Proof (Aadhaar)
- Income Certificate
- Bank Passbook
- Disability Certificate (if applicable)

**Example Schemes:** Old Age Pension, Widow Pension

---

### 6. **GENERIC** (Default for all other schemes)
**Fields:**
- Applicant Category
- Purpose of Application (textarea)
- Previous Beneficiary Status

**Documents:**
- Identity Proof
- Address Proof
- Income Certificate (optional)

## 🚀 Setup Instructions

### Step 1: Run Database Migration

```bash
cd database
python -c "from migrations.versions.003_add_scheme_metadata import upgrade; import asyncio; asyncio.run(upgrade())"
```

Or using Alembic:
```bash
cd database
alembic upgrade head
```

### Step 2: Populate Scheme Metadata

This script automatically assigns metadata to existing schemes based on keywords in their names:

```bash
cd database
python populate_scheme_metadata.py
```

**Output:**
```
==================================================================================
🚀 Starting Scheme Metadata Population
==================================================================================

📋 Found 50 schemes to process

✅ National Scholarship Portal                      → SCHOLARSHIP
✅ PM-KISAN                                        → AGRICULTURE
✅ Mahila Samridhi Yojana                          → WOMEN_WELFARE
✅ Pradhan Mantri Awas Yojana                      → HOUSING
✅ Old Age Pension Scheme                          → PENSION
...

✅ Successfully updated 50 schemes with metadata

✅ Metadata population complete!
💡 Schemes now have dynamic form fields based on their category
```

### Step 3: Verify API Response

Test that schemes return metadata:

```bash
curl http://localhost:8000/schemes/{scheme_id}
```

Response should include:
```json
{
  "id": "...",
  "name": "National Scholarship Portal",
  "scheme_metadata": {
    "category": "education",
    "custom_fields": [...],
    "required_documents": [...]
  }
}
```

## 💻 Usage in Frontend

### Citizen Application Flow

1. **Select Scheme**: Citizen navigates to `/citizen/applications/new?scheme={scheme_code}`

2. **Dynamic Form Renders**: 
   - `DynamicFormGenerator` component loads scheme metadata
   - Renders appropriate fields based on `custom_fields` array
   - Shows all required documents with descriptions

3. **Real-time Validation**:
   - Required fields highlighted with red asterisk (*)
   - Error messages show for invalid inputs
   - Submit button disabled until form is valid

4. **Bank Details** (for DBT schemes):
   - If `disbursement_method === 'DBT'`, bank account form appears
   - Account number and IFSC code required

5. **Submit**:
   - Form data sent to `/citizen/applications` POST endpoint
   - Stored in `applications.form_data` JSON field

### Officer Review Flow

When officers review applications, they see:
- Scheme-specific form data displayed using `FormDataDisplay` component
- Field labels from metadata (not raw JSON keys)
- Formatted values (percentages, selections, lists)
- Required documents checklist

## 🎨 Customizing Forms

### Adding a New Scheme Template

Edit `database/populate_scheme_metadata.py`:

```python
SCHEME_METADATA_TEMPLATES = {
    # ... existing templates ...
    
    "NEW_CATEGORY": {
        "category": "new_category",
        "custom_fields": [
            {
                "id": "custom_field_1",
                "type": "text",
                "label": "Custom Field 1",
                "required": True,
                "placeholder": "Enter value",
                "hint": "Helper text for user"
            },
            {
                "id": "custom_field_2",
                "type": "select",
                "label": "Custom Dropdown",
                "required": True,
                "options": ["Option 1", "Option 2", "Option 3"]
            }
        ],
        "required_documents": [
            {
                "id": "doc_1",
                "label": "Document 1",
                "description": "Description of document",
                "mandatory": True,
                "formats": ["pdf", "jpg"]
            }
        ]
    }
}

# Add keyword mapping
SCHEME_KEYWORD_MAPPING = {
    # ... existing mappings ...
    "keyword": "NEW_CATEGORY",
}
```

Then run the population script again.

### Updating a Single Scheme

Use the backend admin panel or direct database update:

```python
from backend.models import Scheme
from backend.database import get_db

async def update_scheme_metadata():
    async with get_db() as db:
        scheme = await db.get(Scheme, scheme_id)
        scheme.scheme_metadata = {
            "category": "custom",
            "custom_fields": [...],
            "required_documents": [...]
        }
        await db.commit()
```

## 📝 Field Configuration Options

### Text Field
```json
{
  "id": "field_id",
  "type": "text",
  "label": "Field Label",
  "required": true,
  "placeholder": "Placeholder text",
  "hint": "Helper text shown below field"
}
```

### Number Field
```json
{
  "id": "age",
  "type": "number",
  "label": "Age",
  "required": true,
  "min": 18,
  "max": 65,
  "step": 1,
  "placeholder": "Enter age"
}
```

### Select (Dropdown)
```json
{
  "id": "category",
  "type": "select",
  "label": "Category",
  "required": true,
  "options": ["SC", "ST", "OBC", "General"]
}
```

### Multiselect (Checkboxes)
```json
{
  "id": "skills",
  "type": "multiselect",
  "label": "Skills",
  "required": false,
  "options": ["Skill 1", "Skill 2", "Skill 3"]
}
```

### Textarea
```json
{
  "id": "purpose",
  "type": "textarea",
  "label": "Purpose",
  "required": true,
  "rows": 4,
  "placeholder": "Describe..."
}
```

## 🔍 Validation Rules

1. **Required Fields**: Must have non-empty values
2. **Number Ranges**: Validated against min/max
3. **Select**: Must choose from predefined options
4. **Real-time**: Errors show as user types
5. **Submit Prevention**: Form submission disabled until valid

## 🎯 Benefits

✅ **No Code Changes**: Add new schemes without modifying code  
✅ **Scheme-Specific**: Each scheme has appropriate fields  
✅ **Type Safety**: Validation based on field types  
✅ **User-Friendly**: Clear labels, hints, and error messages  
✅ **Document Clarity**: Citizens know what documents are needed upfront  
✅ **RAG Integration**: Custom fields fed to AI engine for eligibility checks  

## 🐛 Troubleshooting

### Scheme not showing custom fields?

Check:
1. Scheme has `scheme_metadata` populated: `SELECT scheme_metadata FROM schemes WHERE id = '...'`
2. API response includes metadata: `GET /schemes/{id}`
3. Frontend receiving metadata: Check browser DevTools Network tab

### Form validation not working?

- Ensure `onValidate` callback is connected
- Check browser console for JavaScript errors
- Verify field IDs match between metadata and formData

### Documents not showing?

- Check `required_documents` array in scheme_metadata
- Ensure it's not null or empty
- Verify component receives metadata prop

## 📊 Database Queries

### Find schemes by category
```sql
SELECT name, scheme_metadata->>'category' as category 
FROM schemes 
WHERE scheme_metadata->>'category' = 'education';
```

### Get all custom fields for a scheme
```sql
SELECT 
  name,
  jsonb_array_elements(scheme_metadata->'custom_fields')->>'label' as field_label
FROM schemes 
WHERE id = '...';
```

### Find applications with specific form data
```sql
SELECT 
  a.application_number,
  a.form_data->>'marks_percentage' as marks
FROM applications a
WHERE a.form_data ? 'marks_percentage';
```

## 🔄 Future Enhancements

- [ ] Conditional fields (show field based on another field's value)
- [ ] File upload fields in metadata
- [ ] Field dependencies and calculations
- [ ] Custom validation rules (regex, custom functions)
- [ ] Multi-language field labels
- [ ] Field grouping and sections
- [ ] Auto-fill from citizen profile

---

**Need Help?** Check the source code comments or reach out to the development team.
