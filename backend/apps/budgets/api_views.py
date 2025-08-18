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
        
        # Use authenticated user
        user = request.user
        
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

@api_view(['GET', 'PUT', 'DELETE'])
@permission_classes([IsAuthenticated])
def budget_detail(request, pk):
    """Get, update, or delete a specific budget"""
    try:
        budget = YearlyBudget.objects.get(pk=pk)
    except YearlyBudget.DoesNotExist:
        return JsonResponse({'error': 'Budget not found'}, status=404)

    if request.method == 'GET':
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

        budget_data = {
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
        return JsonResponse(budget_data)

    elif request.method == 'PUT':
        data = request.data
        logger.info(f"Updating budget {pk} with data: {data}")

        # Update budget fields
        budget.customer = data.get('customer', budget.customer)
        budget.item = data.get('item', budget.item)
        budget.category = data.get('category', budget.category)
        budget.brand = data.get('brand', budget.brand)
        budget.budget_2025 = Decimal(str(data.get('budget_2025', budget.budget_2025)))
        budget.actual_2025 = Decimal(str(data.get('actual_2025', budget.actual_2025)))
        budget.budget_2026 = Decimal(str(data.get('budget_2026', budget.budget_2026)))
        budget.rate = Decimal(str(data.get('rate', budget.rate)))
        budget.stock = int(data.get('stock', budget.stock))
        budget.git = int(data.get('git', budget.git))
        budget.discount = Decimal(str(data.get('discount', budget.discount)))
        budget.save()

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

        return JsonResponse(response_data)

    elif request.method == 'DELETE':
        budget.delete()
        return JsonResponse({'message': 'Budget deleted successfully'}, status=204)

    except Exception as e:
        logger.error(f"Error in budget_detail: {str(e)}")
        return JsonResponse({'error': str(e)}, status=500)
