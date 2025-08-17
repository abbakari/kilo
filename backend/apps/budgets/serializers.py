from rest_framework import serializers
from decimal import Decimal
import json
from .models import (
    YearlyBudget, MonthlyBudget, BudgetTemplate, BudgetHistory,
    BudgetDistribution, BudgetAlert
)

class DecimalEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, Decimal):
            return float(obj)
        return super().default(obj)

class YearlyBudgetSerializer(serializers.ModelSerializer):
    monthly_data = serializers.SerializerMethodField()
    
    class Meta:
        model = YearlyBudget
        fields = [
            'id', 'customer', 'item', 'category', 'brand', 'year',
            'budget_2025', 'actual_2025', 'budget_2026', 'rate', 'stock', 'git', 'discount',
            'yearly_budgets', 'yearly_actuals', 'yearly_values',
            'monthly_data', 'status', 'created_at', 'updated_at'
        ]
    
    def get_monthly_data(self, obj):
        monthly_budgets = obj.monthly_budgets.all().order_by('month_number')
        return [
            {
                'month': mb.month,
                'budgetValue': float(mb.budget_value),
                'actualValue': float(mb.actual_value),
                'rate': float(mb.rate),
                'stock': mb.stock,
                'git': mb.git,
                'discount': float(mb.discount)
            }
            for mb in monthly_budgets
        ]
    
    def to_representation(self, instance):
        data = super().to_representation(instance)
        # Convert Decimal fields to float
        for field in ['budget_2025', 'actual_2025', 'budget_2026', 'rate', 'discount']:
            if data[field] is not None:
                data[field] = float(data[field])
        return data
    
    def create(self, validated_data):
        # Handle JSON fields properly
        yearly_budgets = validated_data.get('yearly_budgets', {})
        yearly_actuals = validated_data.get('yearly_actuals', {})
        yearly_values = validated_data.get('yearly_values', {})
        
        # Convert Decimal values to float for JSON storage
        if yearly_budgets:
            validated_data['yearly_budgets'] = {k: float(v) if isinstance(v, Decimal) else v for k, v in yearly_budgets.items()}
        if yearly_actuals:
            validated_data['yearly_actuals'] = {k: float(v) if isinstance(v, Decimal) else v for k, v in yearly_actuals.items()}
        if yearly_values:
            validated_data['yearly_values'] = {k: float(v) if isinstance(v, Decimal) else v for k, v in yearly_values.items()}
        
        return super().create(validated_data)

class YearlyBudgetCreateSerializer(YearlyBudgetSerializer):
    pass

class MonthlyBudgetSerializer(serializers.ModelSerializer):
    class Meta:
        model = MonthlyBudget
        fields = [
            'month', 'budget_value', 'actual_value', 'rate', 'stock', 'git', 'discount'
        ]
    
    def to_representation(self, instance):
        data = super().to_representation(instance)
        # Convert Decimal fields to float
        for field in ['budget_value', 'actual_value', 'rate', 'discount']:
            if data[field] is not None:
                data[field] = float(data[field])
        return data

class MonthlyBudgetUpdateSerializer(serializers.Serializer):
    monthly_data = serializers.ListField(child=serializers.DictField())
    
    def update_monthly_budgets(self):
        # Placeholder for monthly budget update logic
        pass

class BudgetTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = BudgetTemplate
        fields = '__all__'

class BudgetHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = BudgetHistory
        fields = '__all__'

class BudgetDistributionSerializer(serializers.ModelSerializer):
    class Meta:
        model = BudgetDistribution
        fields = '__all__'

class BudgetAlertSerializer(serializers.ModelSerializer):
    class Meta:
        model = BudgetAlert
        fields = '__all__'

class BudgetSummarySerializer(serializers.Serializer):
    total_budgets = serializers.IntegerField()
    total_value = serializers.DecimalField(max_digits=15, decimal_places=2)
    total_customers = serializers.IntegerField()
    total_items = serializers.IntegerField()