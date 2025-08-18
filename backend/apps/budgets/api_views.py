from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from django.http import JsonResponse
from decimal import Decimal
import json
import logging

from .models import YearlyBudget
from apps.users.models import User

logger = logging.getLogger(__name__)

def decimal_default(obj):
    if isinstance(obj, Decimal):
        return float(obj)
    raise TypeError

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_budgets(request):
    """Get all budgets with proper JSON serialization"""
    try:
        budgets = YearlyBudget.objects.all().order_by('-created_at')
        
        budget_data = []
        for budget in budgets:
            # Get monthly data
            monthly_data = []
            for mb in budget.monthly_budgets.all().order_by('month_number'):
                monthly_data.append({
                    'month': mb.month,
                    'budgetValue': float(mb.budget_value),
                    'actualValue': float(mb.actual_value),
                    'rate': float(mb.rate),
                    'stock': mb.stock,
                    'git': mb.git,
                    'discount': float(mb.discount)
                })
            
            budget_item = {
                'id': budget.id,
                'customer': budget.customer,
                'item': budget.item,
                'category': budget.category,
                'brand': budget.brand,
                'budget_2025': float(budget.budget_2025),
                'actual_2025': float(budget.actual_2025),
                'budget_2026': float(budget.budget_2026),
                'rate': float(budget.rate),
                'stock': budget.stock,
                'git': budget.git,
                'discount': float(budget.discount),
                'monthly_data': monthly_data,
                'status': budget.status,
                'created_at': budget.created_at.isoformat() if budget.created_at else None,
                'updated_at': budget.updated_at.isoformat() if budget.updated_at else None
            }
            budget_data.append(budget_item)
        
        return JsonResponse(budget_data, safe=False)
        
    except Exception as e:
        logger.error(f"Error fetching budgets: {str(e)}")
        return JsonResponse({'error': str(e)}, status=500)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_budget(request):
    """Create a new budget with proper JSON handling"""
    try:
        data = request.data
        logger.info(f"Creating budget with data: {data}")
        
        # Get or create user (for testing)
        user, created = User.objects.get_or_create(
            email='test@example.com',
            defaults={'name': 'Test User', 'role': 'salesman'}
        )
        
        # Create budget with safe defaults
        budget = YearlyBudget.objects.create(
            customer=data.get('customer', 'Unknown Customer'),
            item=data.get('item', 'Unknown Item'),
            category=data.get('category', 'General'),
            brand=data.get('brand', 'Generic'),
            year=data.get('year', '2025'),
            budget_2025=Decimal(str(data.get('budget_2025', 0))),
            actual_2025=Decimal(str(data.get('actual_2025', 0))),
            budget_2026=Decimal(str(data.get('budget_2026', 0))),
            rate=Decimal(str(data.get('rate', 100))),
            stock=int(data.get('stock', 0)),
            git=int(data.get('git', 0)),
            discount=Decimal(str(data.get('discount', 0))),
            yearly_budgets={},  # Empty dict to avoid JSON serialization issues
            yearly_actuals={},
            yearly_values={},
            created_by=user
        )\
        
        logger.info(f"Budget created successfully: {budget.id}")
        
        # Return created budget data
        response_data = {
            'id': budget.id,
            'customer': budget.customer,
            'item': budget.item,
            'category': budget.category,
            'brand': budget.brand,
            'budget_2025': float(budget.budget_2025),
            'actual_2025': float(budget.actual_2025),
            'budget_2026': float(budget.budget_2026),
            'rate': float(budget.rate),
            'stock': budget.stock,
            'git': budget.git,
            'discount': float(budget.discount),
            'monthly_data': [],
            'status': budget.status
        }
        
        return JsonResponse(response_data, status=201)
        
    except Exception as e:
        logger.error(f"Error creating budget: {str(e)}")
        return JsonResponse({'error': str(e)}, status=500)
