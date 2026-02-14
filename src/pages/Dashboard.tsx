import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useProfile } from '@/hooks/useProfile';
import { Layout } from '@/components/layout/Layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { StudentCourse, Booking, DAY_NAMES } from '@/lib/types';
import { 
  Calendar, 
  Clock, 
  BookOpen, 
  ArrowRight, 
  AlertCircle,
  CheckCircle,
  XCircle,
  Loader2,
  User
} from 'lucide-react';
import { format, parseISO, isAfter, addHours } from 'date-fns';
import { ru } from 'date-fns/locale';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

export default function Dashboard() {
  const { user, loading: authLoading, rolesLoading, isAdmin, isManager, isTeacher } = useAuth();
  const { profile } = useProfile();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [studentCourses, setStudentCourses] = useState<StudentCourse[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Redirect to correct dashboard based on role
  useEffect(() => {
    if (!authLoading && !rolesLoading) {
      if (!user) {
        navigate('/auth');
      } else if (isAdmin) {
        navigate('/admin');
      } else if (isManager) {
        navigate('/manager');
      } else if (isTeacher) {
        navigate('/teacher');
      }
      // If none of the above, user stays on student dashboard
    }
  }, [user, authLoading, rolesLoading, isAdmin, isManager, isTeacher, navigate]);

  useEffect(() => {
    if (!user) return;

    const fetchData = async () => {
      // Fetch student courses
      const { data: coursesData } = await supabase
        .from('student_courses')
        .select(`
          *,
          courses (*)
        `)
        .eq('student_id', user.id);

      if (coursesData) {
        const mapped = coursesData.map((sc: any) => ({
          ...sc,
          course: sc.courses,
        }));
        setStudentCourses(mapped);
      }

      // Fetch bookings
      const { data: bookingsData } = await supabase
        .from('bookings')
        .select(`
          *,
          schedules (
            *,
            teachers (
              *,
              profiles:user_id (*)
            ),
            courses (*)
          )
        `)
        .eq('student_id', user.id)
        .order('booking_date', { ascending: true });

      if (bookingsData) {
        const mapped = bookingsData.map((b: any) => ({
          ...b,
          schedule: {
            ...b.schedules,
            teacher: {
              ...b.schedules.teachers,
              profile: b.schedules.teachers.profiles,
            },
            course: b.schedules.courses,
          },
        }));
        setBookings(mapped);
      }

      setLoading(false);
    };

    fetchData();
  }, [user]);

  const canCancelBooking = (booking: Booking) => {
    if (booking.status !== 'confirmed') return false;
    
    const bookingDateTime = new Date(
      `${booking.booking_date}T${booking.schedule?.start_time}`
    );
    const now = new Date();
    const hoursUntilBooking = (bookingDateTime.getTime() - now.getTime()) / (1000 * 60 * 60);
    
    return hoursUntilBooking >= 24;
  };

  const handleCancelBooking = async (bookingId: string) => {
    setCancellingId(bookingId);
    
    const { error } = await supabase
      .from('bookings')
      .update({
        status: 'cancelled',
        cancelled_by: user?.id,
        cancelled_at: new Date().toISOString(),
      })
      .eq('id', bookingId);

    if (error) {
      toast({
        title: 'Ошибка',
        description: 'Не удалось отменить занятие',
        variant: 'destructive',
      });
    } else {
      toast({
        title: 'Занятие отменено',
        description: 'Занятие было успешно отменено',
      });
      
      // Update local state
      setBookings(prev => 
        prev.map(b => 
          b.id === bookingId 
            ? { ...b, status: 'cancelled' as const, cancelled_at: new Date().toISOString() }
            : b
        )
      );
    }
    
    setCancellingId(null);
  };

  const totalLessonsRemaining = studentCourses.reduce((sum, sc) => sum + sc.lessons_remaining, 0);
  const upcomingBookings = bookings.filter(
    b => b.status === 'confirmed' && new Date(b.booking_date) >= new Date(new Date().toDateString())
  );
  const showNoCoursesWarning = studentCourses.length > 0 && totalLessonsRemaining === 0;

  if (authLoading || rolesLoading || loading) {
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
      <div className="container py-8">
        {/* Welcome */}
        <div className="mb-8">
          <h1 className="text-3xl font-display font-bold mb-2">
            Добро пожаловать, {profile?.first_name || 'Ученик'}!
          </h1>
          <p className="text-muted-foreground">
            Управляйте своими занятиями и курсами
          </p>
        </div>

        {/* Warning about no lessons */}
        {showNoCoursesWarning && (
          <Card className="mb-6 border-warning bg-warning/10">
            <CardContent className="flex items-center gap-4 py-4">
              <AlertCircle className="h-8 w-8 text-warning flex-shrink-0" />
              <div>
                <p className="font-medium">К сожалению, у вас закончились занятия</p>
                <p className="text-sm text-muted-foreground">
                  Повторная покупка курса будет со скидкой! 
                  <Button variant="link" className="p-0 h-auto ml-1" asChild>
                    <a href="/#courses">Посмотреть курсы</a>
                  </Button>
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="shadow-soft">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Остаток занятий
              </CardTitle>
              <BookOpen className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{totalLessonsRemaining}</div>
            </CardContent>
          </Card>

          <Card className="shadow-soft">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Предстоящих занятий
              </CardTitle>
              <Calendar className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{upcomingBookings.length}</div>
            </CardContent>
          </Card>

          <Card className="shadow-soft">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Активных курсов
              </CardTitle>
              <CheckCircle className="h-4 w-4 text-success" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">
                {studentCourses.filter(sc => sc.lessons_remaining > 0).length}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* My Courses */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-display font-semibold">Мои курсы</h2>
              <Button variant="outline" size="sm" asChild>
                <a href="/#courses">Купить курс</a>
              </Button>
            </div>

            {studentCourses.length === 0 ? (
              <Card className="shadow-soft">
                <CardContent className="py-8 text-center">
                  <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground mb-4">У вас пока нет курсов</p>
                  <Button asChild>
                    <a href="/#courses">Выбрать курс</a>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {studentCourses.map((sc) => (
                  <Card key={sc.id} className="shadow-soft">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-lg">
                          {sc.course?.name || 'Курс'}
                        </CardTitle>
                        <Badge variant={sc.lessons_remaining > 0 ? 'default' : 'secondary'}>
                          {sc.lessons_remaining > 0 ? 'Активен' : 'Завершён'}
                        </Badge>
                      </div>
                      <CardDescription>
                        {(sc.course?.individual_lessons || 0) > 0 && `${sc.course?.individual_lessons} инд.`}
                        {(sc.course?.individual_lessons || 0) > 0 && (sc.course?.group_lessons || 0) > 0 && ' + '}
                        {(sc.course?.group_lessons || 0) > 0 && `${sc.course?.group_lessons} груп.`}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-muted-foreground">Осталось занятий</p>
                          <p className="text-2xl font-bold">
                            {sc.lessons_remaining} / {sc.lessons_total}
                          </p>
                        </div>
                        <div className="w-24 h-2 bg-secondary rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-primary rounded-full transition-all"
                            style={{ 
                              width: `${(sc.lessons_remaining / sc.lessons_total) * 100}%` 
                            }}
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Bookings */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-display font-semibold">Мои записи</h2>
              <Button size="sm" onClick={() => navigate('/booking')}>
                Записаться
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>

            {bookings.length === 0 ? (
              <Card className="shadow-soft">
                <CardContent className="py-8 text-center">
                  <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground mb-4">У вас пока нет записей</p>
                  <Button onClick={() => navigate('/booking')}>
                    Записаться на занятие
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {bookings.slice(0, 5).map((booking) => {
                  const bookingDate = parseISO(booking.booking_date);
                  const isPast = bookingDate < new Date(new Date().toDateString());
                  const canCancel = canCancelBooking(booking);

                  return (
                    <Card 
                      key={booking.id} 
                      className={`shadow-soft ${
                        booking.status === 'cancelled' ? 'opacity-60' : ''
                      }`}
                    >
                      <CardContent className="py-4">
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-4">
                            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                              <User className="h-6 w-6 text-primary" />
                            </div>
                            <div>
                              <p className="font-medium">
                                {booking.schedule?.teacher?.profile?.first_name}{' '}
                                {booking.schedule?.teacher?.profile?.last_name}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {booking.schedule?.course?.name}
                              </p>
                              <div className="flex items-center gap-4 mt-2 text-sm">
                                <span className="flex items-center gap-1">
                                  <Calendar className="h-3 w-3" />
                                  {format(bookingDate, 'd MMMM', { locale: ru })}
                                </span>
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {booking.schedule?.start_time?.slice(0, 5)}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            {booking.status === 'confirmed' && !isPast && (
                              <Badge variant="default">Подтверждено</Badge>
                            )}
                            {booking.status === 'confirmed' && isPast && (
                              <Badge variant="secondary">Завершено</Badge>
                            )}
                            {booking.status === 'cancelled' && (
                              <Badge variant="destructive">Отменено</Badge>
                            )}
                            {booking.status === 'completed' && (
                              <Badge variant="secondary">Завершено</Badge>
                            )}

                            {canCancel && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button 
                                    variant="ghost" 
                                    size="sm"
                                    className="text-destructive hover:text-destructive"
                                    disabled={cancellingId === booking.id}
                                  >
                                    {cancellingId === booking.id ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <>
                                        <XCircle className="h-4 w-4 mr-1" />
                                        Отменить
                                      </>
                                    )}
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Отменить занятие?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Вы уверены, что хотите отменить занятие{' '}
                                      {format(bookingDate, 'd MMMM', { locale: ru })} в{' '}
                                      {booking.schedule?.start_time?.slice(0, 5)}?
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Нет, оставить</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => handleCancelBooking(booking.id)}
                                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    >
                                      Да, отменить
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
