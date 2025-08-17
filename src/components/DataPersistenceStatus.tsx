import React, { useState, useEffect } from 'react';
import { CheckCircle, AlertTriangle, Database, RefreshCw } from 'lucide-react';
import DataPersistenceManager from '../utils/dataPersistence';

interface DataPersistenceStatusProps {
  user: any;
  dataType: 'budget' | 'forecast';
  compact?: boolean;
}

const DataPersistenceStatus: React.FC<DataPersistenceStatusProps> = ({ 
  user, 
  dataType, 
  compact = false 
}) => {
  const [dataStats, setDataStats] = useState({
    totalItems: 0,
    savedItems: 0,
    submittedItems: 0,
    lastUpdated: null as string | null
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadDataStats = async () => {
      try {
        setIsLoading(true);
        
        if (dataType === 'budget') {
          const allData = await DataPersistenceManager.getSalesBudgetData();
          const userData = allData.filter(item => item.createdBy === user.name);
          const submittedData = userData.filter(item => item.status === 'submitted');
          
          setDataStats({
            totalItems: userData.length,
            savedItems: userData.filter(item => item.status === 'saved').length,
            submittedItems: submittedData.length,
            lastUpdated: userData.length > 0 ? userData[0].lastModified : null
          });
        } else {
          const allData = await DataPersistenceManager.getRollingForecastData();
          const userData = allData.filter(item => item.createdBy === user.name);
          const submittedData = userData.filter(item => item.status === 'submitted');
          
          setDataStats({
            totalItems: userData.length,
            savedItems: userData.filter(item => item.status === 'saved').length,
            submittedItems: submittedData.length,
            lastUpdated: userData.length > 0 ? userData[0].lastModified : null
          });
        }
      } catch (error) {
        console.error('Error loading data stats:', error);
      } finally {
        setIsLoading(false);
      }
    };

    if (user) {
      loadDataStats();
    }
  }, [user, dataType]);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <RefreshCw className="w-4 h-4 animate-spin" />
        <span>Loading data status...</span>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <div className="flex items-center gap-1">
          <Database className="w-4 h-4 text-blue-600" />
          <span className="text-gray-700">
            {dataStats.totalItems} {dataType} items preserved
          </span>
        </div>
        {dataStats.totalItems > 0 && (
          <div className="flex items-center gap-1">
            <CheckCircle className="w-4 h-4 text-green-600" />
            <span className="text-green-700 font-medium">Data Safe</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
      <div className="flex items-center gap-2 mb-3">
        <Database className="w-5 h-5 text-blue-600" />
        <h3 className="text-sm font-medium text-blue-900">
          Data Preservation Status - {dataType === 'budget' ? 'Sales Budget' : 'Rolling Forecast'}
        </h3>
      </div>
      
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
        <div className="text-center">
          <div className="text-lg font-bold text-blue-900">{dataStats.totalItems}</div>
          <div className="text-blue-700">Total Items</div>
        </div>
        
        <div className="text-center">
          <div className="text-lg font-bold text-green-900">{dataStats.savedItems}</div>
          <div className="text-green-700">Saved Items</div>
        </div>
        
        <div className="text-center">
          <div className="text-lg font-bold text-purple-900">{dataStats.submittedItems}</div>
          <div className="text-purple-700">Submitted Items</div>
        </div>
        
        <div className="text-center">
          <div className="flex items-center justify-center gap-1">
            {dataStats.totalItems > 0 ? (
              <>
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span className="text-sm font-medium text-green-700">Protected</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-yellow-600" />
                <span className="text-sm font-medium text-yellow-700">No Data</span>
              </>
            )}
          </div>
          <div className="text-gray-600">Status</div>
        </div>
      </div>
      
      {dataStats.lastUpdated && (
        <div className="mt-3 pt-3 border-t border-blue-200">
          <div className="text-xs text-blue-700">
            Last updated: {new Date(dataStats.lastUpdated).toLocaleString()}
          </div>
        </div>
      )}
      
      <div className="mt-3 pt-3 border-t border-blue-200">
        <div className="text-xs text-blue-800">
          ✅ Your {dataType} data is automatically preserved in the table even after submission for approval.
          This ensures you can continue editing, reference historical data, and maintain backup copies.
        </div>
      </div>
    </div>
  );
};

export default DataPersistenceStatus;