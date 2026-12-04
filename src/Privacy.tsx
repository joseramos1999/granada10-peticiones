import type { ReactNode } from 'react'
import { CLUB } from '../shared/config'
import { Logo, Slash } from './components/ui'
import { useT } from './i18n'

const L = CLUB.legal
const days = 30

const content: Record<'es' | 'en', { title: string; sections: [string, ReactNode][] }> = {
  es: {
    title: 'Política de privacidad',
    sections: [
      ['Responsable', <>{L.company} · CIF {L.cif} · {L.address} · <a href={`mailto:${L.email}`}>{L.email}</a></>],
      ['Qué datos tratamos', <>No pedimos nombre, teléfono ni cuenta. Guardamos un <b>identificador aleatorio de tu móvil</b> (en una cookie técnica llamada <code>g10d</code>), las canciones que pides y la hora de cada petición. Tu dirección IP la trata el proveedor de alojamiento para servir la web y protegerla de ataques; nosotros no la guardamos.</>],
      ['Para qué', <>Para recoger tus peticiones, aplicar el límite de una canción cada {CLUB.cooldownMinutes} minutos, mostrar el ranking de la noche y elaborar estadísticas anónimas de canciones pedidas. No hacemos perfiles ni publicidad.</>],
      ['Base legal', <>Interés legítimo en prestarte el servicio que usas y evitar abusos (art. 6.1.f del RGPD). La cookie <code>g10d</code> es técnica y necesaria para el servicio, por lo que no requiere consentimiento (art. 22.2 de la LSSI). También guardamos en tu navegador el idioma elegido y si ya has leído el aviso inicial.</>],
      ['Cuánto tiempo', <>El identificador vinculado a tus peticiones se borra a los {days} días. Después solo conservamos datos estadísticos que no permiten identificar a nadie.</>],
      ['Con quién se comparte', <>Con los proveedores que alojan la web (Cloudflare) y la base de datos (Supabase, con servidores en la UE), como encargados del tratamiento. Las búsquedas de canciones se envían a Deezer desde nuestro servidor, sin ningún dato tuyo. Algunos proveedores pueden implicar transferencias internacionales amparadas en el Marco de Privacidad de Datos UE–EE. UU. o en cláusulas contractuales tipo.</>],
      ['Tus derechos', <>Puedes pedir acceso, rectificación, supresión, oposición o limitación escribiendo a <a href={`mailto:${L.email}`}>{L.email}</a>. Si crees que no hemos atendido bien tu solicitud, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).</>],
    ],
  },
  en: {
    title: 'Privacy policy',
    sections: [
      ['Controller', <>{L.company} · CIF {L.cif} · {L.address} · <a href={`mailto:${L.email}`}>{L.email}</a></>],
      ['What data we process', <>We don't ask for your name, phone or an account. We store a <b>random identifier for your phone</b> (in a technical cookie called <code>g10d</code>), the songs you request and the time of each request. Your IP address is processed by our hosting provider to serve the site and protect it from attacks; we don't store it.</>],
      ['Why', <>To collect your requests, apply the limit of one song every {CLUB.cooldownMinutes} minutes, show tonight's ranking and produce anonymous statistics about requested songs. No profiling, no advertising.</>],
      ['Legal basis', <>Legitimate interest in providing the service you use and preventing abuse (art. 6.1.f GDPR). The <code>g10d</code> cookie is technical and necessary for the service, so it does not require consent (art. 22.2 LSSI). We also store your chosen language and whether you have read the initial notice in your browser.</>],
      ['How long', <>The identifier linked to your requests is deleted after {days} days. After that we only keep statistics that cannot identify anyone.</>],
      ['Who we share it with', <>With the providers hosting the site (Cloudflare) and the database (Supabase, servers in the EU), as data processors. Song searches are sent to Deezer from our server, without any of your data. Some providers may involve international transfers covered by the EU–US Data Privacy Framework or standard contractual clauses.</>],
      ['Your rights', <>You can request access, rectification, erasure, objection or restriction by writing to <a href={`mailto:${L.email}`}>{L.email}</a>. You can also file a complaint with the Spanish Data Protection Agency (aepd.es).</>],
    ],
  },
}

export default function Privacy() {
  const { lang, t } = useT()
  const c = content[lang]
  return (
    <div className="mx-auto max-w-md px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-12">
      <a href="/" className="mb-6 inline-flex min-h-11 items-center text-sm font-semibold text-muted">
        ← {t.back}
      </a>
      <Logo className="mb-6 w-20" />
      <h1 className="mb-6 text-2xl font-extrabold">{c.title}</h1>
      <div className="flex flex-col gap-5 text-sm leading-relaxed text-white/85 [&_a]:text-accent [&_a]:underline [&_code]:text-accent">
        {c.sections.map(([h, body]) => (
          <section key={h}>
            <h2 className="mb-1 text-base font-bold text-white">
              <Slash />
              {h}
            </h2>
            <p>{body}</p>
          </section>
        ))}
      </div>
    </div>
  )
}
