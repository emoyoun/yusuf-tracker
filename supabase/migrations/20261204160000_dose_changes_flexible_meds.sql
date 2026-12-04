-- Allow per-child medication keys/units on dose changes (self-serve meds).
-- Keep dose_value and time_of_day checks; replace the fixed whitelist with an FK.

alter table public.medication_dose_changes
  drop constraint if exists medication_dose_changes_med_key_valid;

alter table public.medication_dose_changes
  drop constraint if exists medication_dose_changes_unit_by_med;

alter table public.medication_dose_changes
  drop constraint if exists medication_dose_changes_child_med_fkey;

alter table public.medication_dose_changes
  add constraint medication_dose_changes_child_med_fkey
  foreign key (child_id, med_key)
  references public.child_medications (child_id, key)
  on update cascade
  on delete restrict;
