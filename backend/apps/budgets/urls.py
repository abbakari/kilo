from django.urls import path
from . import api_views

app_name = 'budgets'

# Complete CRUD API endpoints
urlpatterns = [
    path('', api_views.get_budgets, name='budget-list'),
    path('create/', api_views.create_budget, name='budget-create'),
    path('<int:pk>/', api_views.budget_detail, name='budget-detail'),
]
