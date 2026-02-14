import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Layout } from '@/components/layout/Layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { Schedule, StudentCourse, DAY_NAMES } from '@/lib/types';
import { Calendar, Clock, User, Loader2, ArrowLeft, CheckCircle, AlertCircle } from 'lucide-react';
import { format, addDays, startOfWeek, isSameDay, parseISO } from 'date-fns';
import { ru } from 'date-fns/locale';
import { useToast } from '@/hooks/use-toast';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export default function Booking() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [studentCourses, setStudentCourses] = useState<StudentCourse[]>([]);
  const [existingBookings, setExistingBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);

  const [selectedCourse, setSelectedCourse] = useState<string>('');
  const [selectedWeekStart, setSelectedWeekStart] = useState(startOfWeek(new Date(), { weekStartsOn: 1 }));

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (!user) return;

    const fetchData = async () => {
      // Fetch student courses with remaining lessons
      const { data: coursesData } = await supabase
        .from('student_courses')
        .select(`
          *,
          courses (*)
        `)
        .eq('student_id', user.id)
        .gt('lessons_remaining', 0);

      if (coursesData) {
        const mapped = coursesData.map((sc: any) => ({
          ...sc,
          course: sc.courses,
        }));
        setStudentCourses(mapped);
        if (mapped.length > 0) {
          setSelectedCourse(mapped[0].course_id);
        }
      }

      // Fetch all active schedules
      const { data: schedulesData } = await supabase
        .from('schedules')
        .select(`
          *,
          teachers (
            *,
            profiles:user_id (*)
          ),
          courses (*)
        `)
        .eq('is_active', true);

      if (schedulesData) {
        const mapped = schedulesData.map((s: any) => ({
          ...s,
          teacher: {
            ...s.teachers,
            profile: s.teachers?.profiles,
          },
          course: s.courses,
        }));
        setSchedules(mapped);
      }

      // Fetch existing bookings for this week
      const weekEnd = addDays(selectedWeekStart, 6);
      const { data: bookingsData } = await supabase
        .from('bookings')
        .select('*')
        .gte('booking_date', format(selectedWeekStart, 'yyyy-MM-dd'))
        .lte('booking_date', format(weekEnd, 'yyyy-MM-dd'))
        .neq('status', 'cancelled');

      if (bookingsData) {
        setExistingBookings(bookingsData);
      }

      setLoading(false);
    };

    fetchData();
  }, [user, selectedWeekStart]);

  const getAvailableSlots = () => {
    if (!selectedCourse) return [];

    const filteredSchedules = schedules.filter(s => s.course_id === selectedCourse);
    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(selectedWeekStart, i));

    return weekDays.flatMap(day => {
      const dayOfWeek = day.getDay();
      const daySchedules = filteredSchedules.filter(s => s.day_of_week === dayOfWeek);

      return daySchedules.map(schedule => {
        // Count existing bookings for this schedule on this day
        const bookingsForSlot = existingBookings.filter(
          b => b.schedule_id === schedule.id && b.booking_date === format(day, 'yyyy-MM-dd')
        );

        const maxParticipants = schedule.course?.max_participants || 1;
        const availableSpots = maxParticipants - bookingsForSlot.length;
        const isUserBooked = bookingsForSlot.some(b => b.student_id === user?.id);

        return {
          schedule,
          date: day,
          availableSpots,
          isUserBooked,
          isFull: availableSpots <= 0,
          isPast: day < new Date(new Date().toDateString()),
        };
      });
    }).sort((a, b) => a.date.getTime() - b.date.getTime());
  };

  const handleBook = async (scheduleId: string, date: Date) => {
    const studentCourse = studentCourses.find(sc => sc.course_id === selectedCourse);
    if (!studentCourse) {
      toast({
        title: 'Ошибка',
        description: 'Не найден активный курс',
        variant: 'destructive',
      });
      return;
    }

    setBooking(true);

    // Create booking
    const { error: bookingError } = await supabase
      .from('bookings')
      .insert({
        student_id: user?.id,
        schedule_id: scheduleId,
        student_course_id: studentCourse.id,
        booking_date: format(date, 'yyyy-MM-dd'),
        status: 'confirmed',
      });

    if (bookingError) {
      toast({
        title: 'Ошибка',
        description: 'Не удалось записаться на занятие',
        variant: 'destructive',
      });
      setBooking(false);
      return;
    }

    // Decrease lessons remaining
    const { error: updateError } = await supabase
      .from('student_courses')
      .update({ lessons_remaining: studentCourse.lessons_remaining - 1 })
      .eq('id', studentCourse.id);

    if (updateError) {
      console.error('Failed to update lessons remaining:', updateError);
    }

    // Update local state
    setStudentCourses(prev =>
      prev.map(sc =>
        sc.id === studentCourse.id
          ? { ...sc, lessons_remaining: sc.lessons_remaining - 1 }
          : sc
      )
    );

    setExistingBookings(prev => [
      ...prev,
      {
        schedule_id: scheduleId,
        booking_date: format(date, 'yyyy-MM-dd'),
        student_id: user?.id,
      },
    ]);

    toast({
      title: 'Записались!',
      description: `Вы записаны на ${format(date, 'd MMMM', { locale: ru })}`,
    });

    setBooking(false);
  };

  const goToPreviousWeek = () => {
    setSelectedWeekStart(prev => addDays(prev, -7));
  };

  const goToNextWeek = () => {
    setSelectedWeekStart(prev => addDays(prev, 7));
  };

  const selectedStudentCourse = studentCourses.find(sc => sc.course_id === selectedCourse);
  const slots = getAvailableSlots();

  if (authLoading || loading) {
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
        <Button variant="ghost" onClick={() => navigate('/dashboard')} className="mb-4">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Назад
        </Button>

        <h1 className="text-3xl font-display font-bold mb-2">Записаться на занятие</h1>
        <p className="text-muted-foreground mb-8">
          Выберите курс и удобное время для занятия
        </p>

        {studentCourses.length === 0 ? (
          <Card className="shadow-soft">
            <CardContent className="py-12 text-center">
              <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Нет активных курсов</h3>
              <p className="text-muted-foreground mb-4">
                Для записи на занятие необходимо приобрести курс
              </p>
              <Button asChild>
                <a href="/#courses">Выбрать курс</a>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Course selector */}
            <Card className="shadow-soft mb-6">
              <CardHeader>
                <CardTitle>Выберите курс</CardTitle>
              </CardHeader>
              <CardContent>
                <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                  <SelectTrigger>
                    <SelectValue placeholder="Выберите курс" />
                  </SelectTrigger>
                  <SelectContent>
                    {studentCourses.map((sc) => (
                      <SelectItem key={sc.course_id} value={sc.course_id}>
                        {sc.course?.name} ({sc.lessons_remaining} занятий)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {selectedStudentCourse && (
                  <div className="mt-4 p-4 bg-secondary/50 rounded-lg">
                    <p className="text-sm">
                      <span className="text-muted-foreground">Осталось занятий: </span>
                      <span className="font-semibold">{selectedStudentCourse.lessons_remaining}</span>
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Week navigation */}
            <div className="flex items-center justify-between mb-6">
              <Button variant="outline" onClick={goToPreviousWeek}>
                ← Предыдущая неделя
              </Button>
              <h2 className="text-lg font-semibold">
                {format(selectedWeekStart, 'd MMMM', { locale: ru })} —{' '}
                {format(addDays(selectedWeekStart, 6), 'd MMMM yyyy', { locale: ru })}
              </h2>
              <Button variant="outline" onClick={goToNextWeek}>
                Следующая неделя →
              </Button>
            </div>

            {/* Available slots */}
            {slots.length === 0 ? (
              <Card className="shadow-soft">
                <CardContent className="py-12 text-center">
                  <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    Нет доступных занятий для выбранного курса на этой неделе
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {slots.map((slot, index) => (
                  <Card 
                    key={`${slot.schedule.id}-${slot.date.toISOString()}`}
                    className={`shadow-soft ${slot.isPast || slot.isFull ? 'opacity-60' : ''}`}
                  >
                    <CardContent className="py-4">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <p className="font-medium">
                            {format(slot.date, 'EEEE, d MMMM', { locale: ru })}
                          </p>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                            <Clock className="h-3 w-3" />
                            {slot.schedule.start_time?.slice(0, 5)} — {slot.schedule.end_time?.slice(0, 5)}
                          </div>
                        </div>
                        {slot.isUserBooked ? (
                          <Badge variant="secondary">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Записаны
                          </Badge>
                        ) : slot.isFull ? (
                          <Badge variant="destructive">Нет мест</Badge>
                        ) : slot.isPast ? (
                          <Badge variant="secondary">Прошло</Badge>
                        ) : (
                          <Badge variant="outline">
                            {slot.availableSpots} {slot.availableSpots === 1 ? 'место' : 'мест'}
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-2 mb-4">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                          <User className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">
                            {slot.schedule.teacher?.profile?.first_name}{' '}
                            {slot.schedule.teacher?.profile?.last_name}
                          </p>
                          {slot.schedule.teacher?.specialization && (
                            <p className="text-xs text-muted-foreground">
                              {slot.schedule.teacher.specialization}
                            </p>
                          )}
                        </div>
                      </div>

                      <Button
                        className="w-full"
                        disabled={slot.isPast || slot.isFull || slot.isUserBooked || booking}
                        onClick={() => handleBook(slot.schedule.id, slot.date)}
                      >
                        {booking ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : slot.isUserBooked ? (
                          'Вы уже записаны'
                        ) : (
                          'Записаться'
                        )}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}
