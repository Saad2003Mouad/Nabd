import { permanentRedirect } from 'next/navigation';

export default function ForDoctorsPage(): never {
  permanentRedirect('/services#doctor');
}
