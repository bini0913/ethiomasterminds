-- Keep School Student direct conversations participant-scoped.
-- Managers may read/reply to direct conversations only when explicitly added;
-- School Admin and Extreme Admin retain their administrative oversight access.
CREATE OR REPLACE FUNCTION public.school_can_access_conversation(p_conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.school_conversations conversation
    WHERE conversation.id = p_conversation_id
      AND (
        public._is_extreme_admin()
        OR public.school_is_admin(conversation.school_id)
        OR (
          conversation.conversation_type = 'class'
          AND EXISTS (
            SELECT 1
            FROM public.school_memberships membership
            WHERE membership.user_id = auth.uid()
              AND membership.school_id = conversation.school_id
              AND membership.status IN ('active', 'suspended')
              AND (
                (membership.school_role = 'teacher' AND EXISTS (
                  SELECT 1
                  FROM public.school_teacher_assignments assignment
                  WHERE assignment.teacher_membership_id = membership.id
                    AND assignment.section_id = conversation.section_id
                ))
                OR (membership.school_role = 'student' AND membership.section_id = conversation.section_id)
                OR (membership.school_role = 'parent' AND EXISTS (
                  SELECT 1
                  FROM public.school_parent_student_links link
                  JOIN public.school_memberships student ON student.id = link.student_membership_id
                  WHERE link.parent_membership_id = membership.id
                    AND link.status = 'active'
                    AND student.section_id = conversation.section_id
                    AND student.status IN ('active', 'suspended')
                ))
              )
          )
        )
        OR (
          conversation.conversation_type = 'direct'
          AND EXISTS (
            SELECT 1
            FROM public.school_conversation_participants participant
            JOIN public.school_memberships membership ON membership.id = participant.membership_id
            WHERE participant.conversation_id = conversation.id
              AND membership.user_id = auth.uid()
              AND membership.school_id = conversation.school_id
              AND membership.status = 'active'
              AND (
                (membership.school_role = 'student' AND membership.id = conversation.student_membership_id)
                OR (membership.school_role = 'parent' AND EXISTS (
                  SELECT 1
                  FROM public.school_parent_student_links link
                  WHERE link.parent_membership_id = membership.id
                    AND link.student_membership_id = conversation.student_membership_id
                    AND link.status = 'active'
                ))
                OR (membership.school_role = 'teacher' AND EXISTS (
                  SELECT 1
                  FROM public.school_teacher_assignments assignment
                  WHERE assignment.teacher_membership_id = membership.id
                    AND assignment.section_id = (
                      SELECT student.section_id
                      FROM public.school_memberships student
                      WHERE student.id = conversation.student_membership_id
                        AND student.school_id = conversation.school_id
                    )
                ))
                OR membership.school_role IN ('admin', 'manager')
              )
          )
        )
      )
  );
$function$;
