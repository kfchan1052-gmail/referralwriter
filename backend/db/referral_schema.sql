drop table if exists contact_details;
drop table if exists practitioner;
drop table if exists practice;


create table practitioner (
   prac_id    integer primary key,
   first_name text not null,
   last_name  text not null,
   salutation text not null,
   speciality text not null,
   ahpra_no   integer
);

-- Practice per practitioner
create table practice (
   practice_name  text not null,
   phone_no       integer,
   practice_email text,
   street_name    text not null,
   street_no      integer not null,
   suburb         text not null,
   street_type    char not null,
   post_code      integer not null,
   practice_id    integer primary key
);

-- contact details
create table contact_details (
   prac_id               integer not null,
   practice_id           integer not null,
   practitioner_email    text not null,
   practitioner_phone_no text not null,
   foreign key ( prac_id )
      references practitioner ( prac_id ),
   foreign key ( practice_id )
      references practice ( practice_id ),
   primary key ( prac_id,
                 practice_id )
);