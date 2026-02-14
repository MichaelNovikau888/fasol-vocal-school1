import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Teacher, Profile } from '@/lib/types';

interface TeacherWithProfile extends Teacher {
  profile: Profile;
}

export function useTeachers() {
  const [teachers, setTeachers] = useState<TeacherWithProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTeachers = async () => {
      const { data, error } = await supabase
        .from('teachers')
        .select(`
          *,
          profiles!teachers_user_id_fkey (*)
        `)
        .eq('is_active', true);

      if (!error && data) {
        const teachersWithProfile = data.map((t: any) => ({
          ...t,
          profile: t.profiles,
        }));
        setTeachers(teachersWithProfile);
      }
      setLoading(false);
    };

    fetchTeachers();
  }, []);

  return { teachers, loading };
}
