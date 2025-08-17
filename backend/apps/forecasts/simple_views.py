from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
import json
import logging

from .models import CustomerItemForecast
from apps.users.models import User

logger = logging.getLogger(__name__)

@csrf_exempt
@require_http_methods(["GET"])
def get_forecasts(request):
    """Get all forecasts - no authentication required"""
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
                'eta': ''
            }
            forecast_data.append(forecast_item)
        
        return JsonResponse(forecast_data, safe=False)
        
    except Exception as e:
        logger.error(f"Error fetching forecasts: {str(e)}")
        return JsonResponse([], safe=False)

@csrf_exempt
@require_http_methods(["POST"])
def create_forecast(request):
    """Create a new forecast - no authentication required"""
    try:
        data = json.loads(request.body)
        logger.info(f"Creating forecast with data: {data}")
        
        # Get or create user
        user, created = User.objects.get_or_create(
            email='test@example.com',
            defaults={'name': 'Test User', 'role': 'salesman'}
        )
        
        # Get or create customer and item
        from .models import Customer, Item
        
        customer_name = data.get('customerName') or data.get('customer', 'Unknown Customer')
        item_name = data.get('itemName') or data.get('item', 'Unknown Item')
        
        customer, _ = Customer.objects.get_or_create(
            name=customer_name,
            defaults={
                'id': f'CUST_{len(Customer.objects.all()) + 1}',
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
                'id': f'ITEM_{len(Item.objects.all()) + 1}',
                'sku': f'SKU{len(Item.objects.all()) + 1:03d}',
                'category': 'General',
                'brand': 'Generic',
                'unit_price': 100,
                'cost_price': 80
            }
        )
        
        forecast = CustomerItemForecast.objects.create(
            id=f'FORECAST_{len(CustomerItemForecast.objects.all()) + 1}',
            customer=customer,
            item=item,
            yearly_total=int(data.get('forecast', 0)),
            created_by=user
        )
        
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