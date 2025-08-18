from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.http import JsonResponse
from decimal import Decimal
import logging

from .models import CustomerItemForecast
from apps.users.models import User

logger = logging.getLogger(__name__)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_forecasts(request):
    """Get all forecasts with proper JSON serialization"""
    try:
        forecasts = CustomerItemForecast.objects.all().order_by('-created_at')
        
        forecast_data = []
        for forecast in forecasts:
            forecast_item = {
                'id': str(forecast.id),
                'customer': forecast.customer.name,
                'item': forecast.item.name,
                'bud25': 0,
                'ytd25': 0,
                'forecast': forecast.yearly_total,
                'stock': 0,
                'git': 0,
                'eta': '',
                'created_at': forecast.created_at.isoformat() if forecast.created_at else None,
                'updated_at': forecast.updated_at.isoformat() if forecast.updated_at else None
            }
            forecast_data.append(forecast_item)
        
        # Always return an array, even if empty
        return JsonResponse(forecast_data if forecast_data else [], safe=False)
        
    except Exception as e:
        logger.error(f"Error fetching forecasts: {str(e)}")
        return JsonResponse({'error': str(e)}, status=500)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_forecast(request):
    """Create a new forecast"""
    try:
        data = request.data
        logger.info(f"Creating forecast with data: {data}")
        
        # Use authenticated user
        user = request.user
        
        # Get or create customer and item first
        from .models import Customer, Item
        
        customer_name = data.get('customerName') or data.get('customer', 'Unknown Customer')
        item_name = data.get('itemName') or data.get('item', 'Unknown Item')
        
        customer, _ = Customer.objects.get_or_create(
            name=customer_name,
            defaults={
                'id': f'CUST_{customer_name[:10]}',
                'code': f'C{len(Customer.objects.all()) + 1:03d}',
                'email': 'test@example.com',
                'phone': '+1234567890',
                'region': 'Default',
                'segment': 'General',
                'credit_limit': 100000
            }
        )
        
        item, _ = Item.objects.get_or_create(
            name=item_name,
            defaults={
                'id': f'ITEM_{item_name[:10]}',
                'sku': f'SKU{len(Item.objects.all()) + 1:03d}',
                'category': 'General',
                'brand': 'Generic',
                'unit_price': 100,
                'cost_price': 80
            }
        )
        
        forecast = CustomerItemForecast.objects.create(
            id=f'FORECAST_{customer.id}_{item.id}_{user.id}',
            customer=customer,
            item=item,
            yearly_total=int(data.get('forecast', 0)),
            yearly_budget_impact=Decimal(str(data.get('forecast', 0))) * Decimal('100'),
            created_by=user
        )
        
        logger.info(f"Forecast created successfully: {forecast.id}")
        
        response_data = {
            'id': str(forecast.id),
            'customer': forecast.customer.name,
            'item': forecast.item.name,
            'bud25': 0,
            'ytd25': 0,
            'forecast': forecast.yearly_total,
            'stock': 0,
            'git': 0,
            'eta': ''
        }
        
        return JsonResponse(response_data, status=201)
        
    except Exception as e:
        logger.error(f"Error creating forecast: {str(e)}")
        return JsonResponse({'error': str(e)}, status=500)

@api_view(['GET', 'PUT', 'DELETE'])
@permission_classes([IsAuthenticated])
def forecast_detail(request, pk):
    """Get, update, or delete a specific forecast"""
    try:
        forecast = CustomerItemForecast.objects.get(pk=pk)
    except CustomerItemForecast.DoesNotExist:
        return JsonResponse({'error': 'Forecast not found'}, status=404)

    if request.method == 'GET':
        forecast_data = {
            'id': str(forecast.id),
            'customer': forecast.customer.name,
            'item': forecast.item.name,
            'bud25': 0,
            'ytd25': 0,
            'forecast': forecast.yearly_total,
            'stock': 0,
            'git': 0,
            'eta': '',
            'created_at': forecast.created_at.isoformat() if forecast.created_at else None,
            'updated_at': forecast.updated_at.isoformat() if forecast.updated_at else None
        }
        return JsonResponse(forecast_data)

    elif request.method == 'PUT':
        data = request.data
        logger.info(f"Updating forecast {pk} with data: {data}")

        # Update forecast fields
        forecast.yearly_total = int(data.get('forecast', forecast.yearly_total))
        forecast.yearly_budget_impact = Decimal(str(data.get('forecast', forecast.yearly_total))) * Decimal('100')
        forecast.save()

        response_data = {
            'id': str(forecast.id),
            'customer': forecast.customer.name,
            'item': forecast.item.name,
            'bud25': 0,
            'ytd25': 0,
            'forecast': forecast.yearly_total,
            'stock': 0,
            'git': 0,
            'eta': ''
        }

        return JsonResponse(response_data)

    elif request.method == 'DELETE':
        forecast.delete()
        return JsonResponse({'message': 'Forecast deleted successfully'}, status=204)

    except Exception as e:
        logger.error(f"Error in forecast_detail: {str(e)}")
        return JsonResponse({'error': str(e)}, status=500)
