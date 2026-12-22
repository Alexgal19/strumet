'use client';

import { Loader2 } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAppContext } from '@/context/app-context';
import { useEmployees } from '@/hooks/use-employees';
import { HiresAndFiresTab } from '@/components/statystyki/hires-and-fires-tab';
import { OrdersTab } from '@/components/statystyki/orders-tab';
import { ReportTab } from '@/components/statystyki/report-tab';
import { OverviewTab } from '@/components/statystyki/overview-tab';

import { t } from '@/lib/i18n';
export default function StatisticsPage() {
    const { isLoading: isContextLoading } = useAppContext();
    const { employees: activeEmployees, isLoading: isEmployeesLoading } = useEmployees('aktywny');
    const isLoading = isContextLoading || isEmployeesLoading;

    return (
        <div className="min-h-full flex flex-col w-full">
            <PageHeader
                title={t('stats.statisticsAndPlanning')}
                description={t('stats.keyFiguresAndStaffingNeeds')}
            />
            {isLoading && activeEmployees.length === 0 ? (
                <div className="flex h-full w-full items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin" />
                </div>
            ) : (
                <Tabs defaultValue="report" className="flex-grow flex flex-col">
                    <TabsList className="grid w-full grid-cols-4 lg:w-auto lg:self-start">
                        <TabsTrigger value="report" className="text-xs sm:text-sm">{t('stats.report')}</TabsTrigger>
                        <TabsTrigger value="hires_fires" className="text-xs sm:text-sm">{t('stats.analysis')}</TabsTrigger>
                        <TabsTrigger value="orders" className="text-xs sm:text-sm">{t('stats.orders')}</TabsTrigger>
                        <TabsTrigger value="overview" className="text-xs sm:text-sm">{t('stats.overview')}</TabsTrigger>
                    </TabsList>
                    <TabsContent value="report" className="flex-grow mt-6">
                        <ReportTab />
                    </TabsContent>
                    <TabsContent value="hires_fires" className="flex-grow mt-6">
                        <HiresAndFiresTab />
                    </TabsContent>
                    <TabsContent value="orders" className="flex-grow mt-6">
                        <OrdersTab />
                    </TabsContent>
                    <TabsContent value="overview" className="flex-grow mt-6">
                        <OverviewTab />
                    </TabsContent>
                </Tabs>
            )}
        </div>
    );
}
