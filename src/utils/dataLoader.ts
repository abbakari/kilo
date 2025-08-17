// Utility for loading and merging data to ensure persistence
import DataPersistenceManager from './dataPersistence';

export interface DataLoaderOptions {
  user: any;
  dataType: 'budget' | 'forecast';
  backendData: any[];
  onDataMerged: (mergedData: any[]) => void;
}

export class DataLoader {
  // Load and merge backend data with saved user data
  static async loadAndMergeData(options: DataLoaderOptions): Promise<void> {
    const { user, dataType, backendData, onDataMerged } = options;
    
    if (!user) {
      onDataMerged(backendData);
      return;
    }

    try {
      console.log(`🔄 Loading and merging ${dataType} data for user: ${user.name}`);
      
      let savedUserData: any[] = [];
      
      if (dataType === 'budget') {
        savedUserData = await DataPersistenceManager.getSalesBudgetDataByUser(user.name);
      } else {
        savedUserData = await DataPersistenceManager.getRollingForecastDataByUser(user.name);
      }

      if (savedUserData.length === 0) {
        console.log(`ℹ️ No saved ${dataType} data found for user: ${user.name}`);
        onDataMerged(backendData);
        return;
      }

      console.log(`📊 Found ${savedUserData.length} saved ${dataType} items for user: ${user.name}`);
      
      // Merge saved data with backend data
      const mergedData = [...backendData];
      let addedCount = 0;
      let updatedCount = 0;

      savedUserData.forEach(savedItem => {
        const existingIndex = mergedData.findIndex(item =>
          item.customer === savedItem.customer && item.item === savedItem.item
        );

        if (existingIndex >= 0) {
          // Update existing item with saved data
          if (dataType === 'budget') {
            mergedData[existingIndex] = {
              ...mergedData[existingIndex],
              budget2026: savedItem.budget2026,
              budgetValue2026: savedItem.budgetValue2026,
              discount: savedItem.discount,
              monthlyData: savedItem.monthlyData,
              // Preserve dynamic year structure
              yearlyBudgets: {
                ...mergedData[existingIndex].yearlyBudgets,
                '2026': savedItem.budget2026
              },
              yearlyValues: {
                ...mergedData[existingIndex].yearlyValues,
                '2026': savedItem.budgetValue2026
              }
            };
          } else {
            mergedData[existingIndex] = {
              ...mergedData[existingIndex],
              forecast: savedItem.forecastTotal,
              // Preserve forecast data for monthly breakdown
              savedForecastData: savedItem.forecastData
            };
          }
          updatedCount++;
        } else {
          // Add new item from saved data
          if (dataType === 'budget') {
            const newItem = {
              id: Math.max(...mergedData.map(item => item.id || 0)) + 1,
              selected: false,
              customer: savedItem.customer,
              item: savedItem.item,
              category: savedItem.category,
              brand: savedItem.brand,
              itemCombined: `${savedItem.item} (${savedItem.category} - ${savedItem.brand})`,
              yearlyBudgets: { '2025': savedItem.budget2025, '2026': savedItem.budget2026 },
              yearlyActuals: { '2025': savedItem.actual2025 },
              yearlyValues: { '2026': savedItem.budgetValue2026 },
              budget2025: savedItem.budget2025,
              actual2025: savedItem.actual2025,
              budget2026: savedItem.budget2026,
              rate: savedItem.rate,
              stock: savedItem.stock,
              git: savedItem.git,
              budgetValue2026: savedItem.budgetValue2026,
              discount: savedItem.discount,
              monthlyData: savedItem.monthlyData
            };
            mergedData.push(newItem);
          } else {
            const newItem = {
              id: `saved_${Date.now()}_${Math.random()}`,
              customer: savedItem.customer,
              item: savedItem.item,
              bud25: savedItem.budgetData?.bud25 || 0,
              ytd25: savedItem.budgetData?.ytd25 || 0,
              forecast: savedItem.forecastTotal,
              stock: savedItem.budgetData?.stock || 0,
              git: savedItem.budgetData?.git || 0,
              eta: savedItem.budgetData?.eta || '',
              savedForecastData: savedItem.forecastData
            };
            mergedData.push(newItem);
          }
          addedCount++;
        }
      });

      console.log(`✅ Data merge complete for ${dataType}:`);
      console.log(`   - Updated existing items: ${updatedCount}`);
      console.log(`   - Added new items: ${addedCount}`);
      console.log(`   - Total items in table: ${mergedData.length}`);
      
      onDataMerged(mergedData);
      
    } catch (error) {
      console.error(`❌ Error loading and merging ${dataType} data:`, error);
      // Fallback to backend data only
      onDataMerged(backendData);
    }
  }

  // Ensure data persistence after user actions
  static async ensureDataPersistence(dataType: 'budget' | 'forecast', data: any[], user: any): Promise<void> {
    if (!user || !data.length) return;

    try {
      console.log(`💾 Ensuring ${dataType} data persistence for ${data.length} items`);
      
      // Save current state to localStorage as backup
      const backupKey = `${dataType}_data_backup_${user.name}`;
      localStorage.setItem(backupKey, JSON.stringify({
        data,
        timestamp: new Date().toISOString(),
        user: user.name
      }));
      
      console.log(`✅ ${dataType} data backed up to localStorage`);
      
    } catch (error) {
      console.error(`❌ Error ensuring ${dataType} data persistence:`, error);
    }
  }

  // Restore data from backup if needed
  static restoreFromBackup(dataType: 'budget' | 'forecast', user: any): any[] {
    if (!user) return [];

    try {
      const backupKey = `${dataType}_data_backup_${user.name}`;
      const backup = localStorage.getItem(backupKey);
      
      if (backup) {
        const parsedBackup = JSON.parse(backup);
        console.log(`🔄 Restored ${dataType} data from backup for user: ${user.name}`);
        console.log(`   - Backup timestamp: ${parsedBackup.timestamp}`);
        console.log(`   - Items restored: ${parsedBackup.data.length}`);
        return parsedBackup.data;
      }
      
    } catch (error) {
      console.error(`❌ Error restoring ${dataType} data from backup:`, error);
    }
    
    return [];
  }
}

export default DataLoader;