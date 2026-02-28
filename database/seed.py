"""
Standalone seed script — creates demo users + sample schemes.
Run from project root: python database/seed.py
"""
import asyncio
import os
import sys
import uuid

# Fix Windows cp1252 encoding for any non-ASCII output
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

# Add project root to path
PROJECT_ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.path.insert(0, PROJECT_ROOT)

# Change CWD to backend so config.py finds backend/.env and relative DB path
BACKEND_DIR = os.path.normpath(os.path.join(PROJECT_ROOT, 'backend'))
os.chdir(BACKEND_DIR)

# Override DATABASE_URL before any backend imports
os.environ['DATABASE_URL'] = 'sqlite+aiosqlite:///./yojanatracker.db'

import bcrypt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from backend.models import User, Scheme, Base, UserRole

DATABASE_URL = 'sqlite+aiosqlite:///./yojanatracker.db'


def hash_pw(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


DEMO_USERS = [
    {
        'id': str(uuid.uuid4()),
        'email': 'priya@demo.in',
        'hashed_password': hash_pw('demo123'),
        'full_name': 'Priya Devi',
        'phone': '9876543210',
        'role': UserRole.CITIZEN,
        'state': 'Bihar',
        'district': 'Patna',
        'annual_income': 48000.0,
        'caste_category': 'OBC',
        'aadhaar_verified': True,
        'is_active': True,
        'is_verified': True,
    },
    {
        'id': str(uuid.uuid4()),
        'email': 'ravi.officer@demo.in',
        'hashed_password': hash_pw('demo123'),
        'full_name': 'Ravi Kumar Singh',
        'phone': '9876543211',
        'role': UserRole.OFFICER,
        'state': 'Bihar',
        'district': 'Patna',
        'department': 'Welfare Department',
        'designation': 'Field Officer',
        'is_active': True,
        'is_verified': True,
    },
    {
        'id': str(uuid.uuid4()),
        'email': 'supervisor@demo.in',
        'hashed_password': hash_pw('demo123'),
        'full_name': 'Meena Sharma',
        'phone': '9876543212',
        'role': UserRole.SUPERVISOR,
        'state': 'Bihar',
        'department': 'Welfare Department',
        'designation': 'Supervisor',
        'is_active': True,
        'is_verified': True,
    },
    {
        'id': str(uuid.uuid4()),
        'email': 'admin@yojana.gov.in',
        'hashed_password': hash_pw('admin123'),
        'full_name': 'YojanaTracker Admin',
        'phone': '9999999999',
        'role': UserRole.ADMIN,
        'is_active': True,
        'is_verified': True,
    },
]

SAMPLE_SCHEMES = [
    {
        'id': str(uuid.uuid4()),
        'scheme_code': 'PM-KISAN-001',
        'name': 'PM Kisan Samman Nidhi',
        'ministry': 'Ministry of Agriculture and Farmers Welfare',
        'department': 'Department of Agriculture',
        'description': 'Income support of ₹6000/year to small and marginal farmers in 3 installments.',
        'benefits': '₹6,000 per year via DBT in 3 equal installments of ₹2,000.',
        'benefit_amount': 6000.0,
        'disbursement_method': 'DBT',
        'required_documents': ['Aadhaar', 'Land Records', 'Bank Passbook'],
        'caste_eligibility': ['GEN', 'OBC', 'SC', 'ST'],
        'is_active': True,
        'is_central': True,
    },
    {
        'id': str(uuid.uuid4()),
        'scheme_code': 'PMAY-G-001',
        'name': 'Pradhan Mantri Awas Yojana (Gramin)',
        'ministry': 'Ministry of Rural Development',
        'department': 'Department of Rural Development',
        'description': 'Financial assistance for construction of pucca houses for rural BPL households.',
        'benefits': '₹1.2 lakh (plains) or ₹1.3 lakh (hills/NE) for house construction.',
        'benefit_amount': 120000.0,
        'disbursement_method': 'DBT Installments',
        'income_limit': 60000.0,
        'required_documents': ['Aadhaar', 'BPL Certificate', 'Land Documents', 'Bank Passbook'],
        'is_active': True,
        'is_central': True,
    },
    {
        'id': str(uuid.uuid4()),
        'scheme_code': 'PMJAY-001',
        'name': 'Pradhan Mantri Jan Arogya Yojana (Ayushman Bharat)',
        'ministry': 'Ministry of Health and Family Welfare',
        'department': 'National Health Authority',
        'description': 'Health insurance cover of ₹5 lakh per family per year.',
        'benefits': '₹5 lakh health coverage per family at empaneled hospitals.',
        'benefit_amount': 500000.0,
        'disbursement_method': 'Cashless Treatment',
        'required_documents': ['Aadhaar', 'Ration Card', 'SECC Letter'],
        'is_active': True,
        'is_central': True,
    },
    {
        'id': str(uuid.uuid4()),
        'scheme_code': 'PMSBY-001',
        'name': 'Pradhan Mantri Suraksha Bima Yojana',
        'ministry': 'Ministry of Finance',
        'department': 'Department of Financial Services',
        'description': 'Accidental death and disability insurance at ₹12/year premium.',
        'benefits': '₹2 lakh on accidental death/permanent disability.',
        'benefit_amount': 200000.0,
        'disbursement_method': 'Insurance Claim',
        'min_age': 18,
        'max_age': 70,
        'required_documents': ['Aadhaar', 'Bank Passbook'],
        'is_active': True,
        'is_central': True,
    },
    {
        'id': str(uuid.uuid4()),
        'scheme_code': 'APY-001',
        'name': 'Atal Pension Yojana',
        'ministry': 'Ministry of Finance',
        'department': 'Department of Financial Services',
        'description': 'Guaranteed pension for unorganized sector workers — ₹1000–₹5000/month after 60.',
        'benefits': 'Fixed monthly pension of ₹1,000–₹5,000 after age 60.',
        'disbursement_method': 'Monthly Pension',
        'min_age': 18,
        'max_age': 40,
        'required_documents': ['Aadhaar', 'Bank Passbook', 'Mobile Number'],
        'is_active': True,
        'is_central': True,
    },
    {
        'id': str(uuid.uuid4()),
        'scheme_code': 'PMJJBY-001',
        'name': 'Pradhan Mantri Jeevan Jyoti Bima Yojana',
        'ministry': 'Ministry of Finance',
        'department': 'Department of Financial Services',
        'description': 'Life insurance cover of ₹2 lakh at ₹330/year premium for bank account holders.',
        'benefits': '₹2 lakh life insurance coverage.',
        'benefit_amount': 200000.0,
        'disbursement_method': 'Insurance Claim',
        'min_age': 18,
        'max_age': 50,
        'income_limit': 300000.0,
        'required_documents': ['Aadhaar', 'Bank Passbook'],
        'is_active': True,
        'is_central': True,
    },
]


async def seed():
    engine = create_async_engine(
        DATABASE_URL,
        echo=False,
        connect_args={'check_same_thread': False},
    )
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print('[OK] Tables created/verified')

    async with async_session() as session:
        # Skip if data already present (safe re-run)
        result = await session.execute(select(User).limit(1))
        if result.scalars().first():
            print('[INFO] Data already exists -- skipping.  Delete yojanatracker.db to re-seed.')
            await engine.dispose()
            return

        for user_data in DEMO_USERS:
            session.add(User(**user_data))
        for scheme_data in SAMPLE_SCHEMES:
            session.add(Scheme(**scheme_data))
        await session.commit()

    print(f'[OK] Seeded {len(DEMO_USERS)} users + {len(SAMPLE_SCHEMES)} schemes')
    print()
    print('Demo credentials:')
    for role, email, pw in [
        ('citizen',    'priya@demo.in',        'demo123'),
        ('officer',    'ravi.officer@demo.in',  'demo123'),
        ('supervisor', 'supervisor@demo.in',    'demo123'),
        ('admin',      'admin@yojana.gov.in',   'admin123'),
    ]:
        print(f'  {role:<12} {email:<35} {pw}')

    await engine.dispose()


if __name__ == '__main__':
    asyncio.run(seed())
