import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Layout } from '@/components/layout/Layout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Users, Calendar, CreditCard, UserCog, BookOpen, GraduationCap, ClipboardList } from 'lucide-react';
import { RoleManagement } from '@/components/manager/RoleManagement';
import { CourseManagement } from '@/components/manager/CourseManagement';
import { TeacherManagement } from '@/components/manager/TeacherManagement';
import { ScheduleManagement } from '@/components/manager/ScheduleManagement';
import { TrialRequestsManagement } from '@/components/manager/TrialRequestsManagement';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function ManagerDashboard() {
  const { user, loading, rolesLoading, hasRole } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('requests');

  useEffect(() => {
    if (!loading && !rolesLoading && (!user || (!hasRole('manager') && !hasRole('admin')))) {
      navigate('/dashboard');
    }
  }, [user, loading, rolesLoading, hasRole, navigate]);

  if (loading || rolesLoading) {
    return (
      <Layout showFooter={false}>
        <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout showFooter={false}>
      <div className="container py-4 md:py-8">
        {/* Заголовок */}
        <h1 className="text-2xl md:text-3xl font-display font-bold mb-4 md:mb-8">
          Панель менеджера
        </h1>
        
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          {/* Tabs Navigation - Адаптивная */}
          <TabsList className="mb-4 md:mb-6 flex-wrap gap-1 h-auto p-1">
            <TabsTrigger value="requests" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm px-2 md:px-4 py-2">
              <ClipboardList className="h-3 w-3 md:h-4 md:w-4" />
              <span className="hidden sm:inline">Заявки</span>
              <span className="sm:hidden">Зая</span>
            </TabsTrigger>
            <TabsTrigger value="courses" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm px-2 md:px-4 py-2">
              <BookOpen className="h-3 w-3 md:h-4 md:w-4" />
              <span className="hidden sm:inline">Тарифы</span>
              <span className="sm:hidden">Тар</span>
            </TabsTrigger>
            <TabsTrigger value="teachers" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm px-2 md:px-4 py-2">
              <GraduationCap className="h-3 w-3 md:h-4 md:w-4" />
              <span className="hidden sm:inline">Преподаватели</span>
              <span className="sm:hidden">Преп</span>
            </TabsTrigger>
            <TabsTrigger value="schedule" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm px-2 md:px-4 py-2">
              <Calendar className="h-3 w-3 md:h-4 md:w-4" />
              <span className="hidden sm:inline">Расписание</span>
              <span className="sm:hidden">Расп</span>
            </TabsTrigger>
            <TabsTrigger value="roles" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm px-2 md:px-4 py-2">
              <UserCog className="h-3 w-3 md:h-4 md:w-4" />
              <span className="hidden sm:inline">Роли</span>
              <span className="sm:hidden">Роли</span>
            </TabsTrigger>
            <TabsTrigger value="students" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm px-2 md:px-4 py-2">
              <Users className="h-3 w-3 md:h-4 md:w-4" />
              <span className="hidden sm:inline">Ученики</span>
              <span className="sm:hidden">Учен</span>
            </TabsTrigger>
            <TabsTrigger value="payments" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm px-2 md:px-4 py-2">
              <CreditCard className="h-3 w-3 md:h-4 md:w-4" />
              <span className="hidden sm:inline">Оплаты</span>
              <span className="sm:hidden">Опл</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="requests">
            <TrialRequestsManagement />
          </TabsContent>

          <TabsContent value="courses">
            <CourseManagement />
          </TabsContent>

          <TabsContent value="teachers">
            <TeacherManagement />
          </TabsContent>

          <TabsContent value="schedule">
            <ScheduleManagement />
          </TabsContent>

          <TabsContent value="roles">
            <RoleManagement />
          </TabsContent>

          <TabsContent value="students">
            <Card className="shadow-soft">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg md:text-xl">
                  <Users className="h-5 w-5 text-primary" />
                  Ученики
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm md:text-base text-muted-foreground">
                  Управление учениками (в разработке)
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="payments">
            <Card className="shadow-soft">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg md:text-xl">
                  <CreditCard className="h-5 w-5 text-primary" />
                  Офлайн-оплаты
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm md:text-base text-muted-foreground">
                  Добавление занятий при офлайн-оплате (в разработке)
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
