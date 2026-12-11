import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { LinkButton } from "@/components/ui/button";
import { Container, PageHeader } from "@/components/ui/misc";

export const metadata = { title: "Как работи", description: "От избора на курс до сертификата — стъпка по стъпка.", alternates: { canonical: "/how-it-works" } };

const STEPS = [
  ["Изберете курс", "Разгледайте каталога по направление, ниво и цена. На страницата на курса виждате програмата, продължителността, срока на достъп и безплатните уроци."],
  ["Създайте профил", "Регистрацията отнема минута. Потвърждавате имейла си и получавате достъп до своето табло."],
  ["Запишете се", "Безплатните курсове се отключват веднага. За платените плащате еднократно — достъпът се активира автоматично след потвърждение на плащането."],
  ["Учете в своето темпо", "Уроците са кратки — видео, текст и задачи. Прогресът и мястото във видеото се запазват, така че продължавате оттам, докъдето сте стигнали."],
  ["Проверете знанията си", "Някои курсове имат тестове. Виждате резултата веднага, а отговорите със свободен текст се проверяват от преподавател."],
  ["Вземете сертификат", "Ако курсът предлага сертификат, след изпълнение на условията го изтегляте като PDF. Всеки сертификат има код за онлайн проверка."],
];

export default function HowItWorks() {
  return (
    <>
      <PageHeader title="Как работи" description="Шест стъпки от избора на курс до сертификата.">
        <Breadcrumbs items={[{ label: "Как работи" }]} />
      </PageHeader>
      <Container className="py-12 sm:py-16">
        <ol className="max-w-3xl">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="relative flex gap-6 pb-10 last:pb-0">
              {i < STEPS.length - 1 && <span aria-hidden className="absolute left-5 top-11 h-[calc(100%-2.75rem)] w-px bg-line" />}
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-[15px] font-bold tabular text-white">{i + 1}</span>
              <div className="pt-1.5"><h2 className="text-xl font-bold">{t}</h2><p className="mt-2 text-[16px] text-body">{d}</p></div>
            </li>
          ))}
        </ol>
        <div className="mt-14 flex flex-wrap gap-3"><LinkButton href="/courses">Разгледай курсовете</LinkButton><LinkButton href="/faq" variant="outline">Въпроси и отговори</LinkButton></div>
      </Container>
    </>
  );
}
