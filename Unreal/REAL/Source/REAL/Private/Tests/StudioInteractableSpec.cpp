// Runs the shared test vectors (interop/test_vectors/interactable.json) against the Unreal port.
// Editor: Automation tab, filter "Studio.Interactable". Headless: Tools/unreal/build/build.py test.
#include "Misc/AutomationTest.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Dom/JsonObject.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "REAL.h"
#include "StudioInteractableSM.h"

BEGIN_DEFINE_SPEC(FStudioInteractableSpec, "Studio.Interactable.SharedVectors",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ClientContext | EAutomationTestFlags::ProductFilter)
	TSharedPtr<FJsonObject> Vectors;
END_DEFINE_SPEC(FStudioInteractableSpec)

void FStudioInteractableSpec::Define()
{
	BeforeEach([this]()
	{
		FString Text;
		const FString Path = FPaths::Combine(RealStudio::RepoRoot(), TEXT("interop/test_vectors/interactable.json"));
		TestTrue(TEXT("vectors file readable"), FFileHelper::LoadFileToString(Text, *Path));
		TestTrue(TEXT("vectors parse"), FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), Vectors));
	});

	It("passes every shared vector case", [this]()
	{
		const double Tol = Vectors->GetNumberField(TEXT("tolerance"));
		for (const TSharedPtr<FJsonValue>& CaseValue : Vectors->GetArrayField(TEXT("cases")))
		{
			const TSharedPtr<FJsonObject> Case = CaseValue->AsObject();
			const TSharedPtr<FJsonObject> Cfg = Case->GetObjectField(TEXT("config"));
			FStudioInteractableSM SM;
			SM.Config.InteractRangeM = Cfg->GetNumberField(TEXT("interact_range_m"));
			SM.Config.OpenSeconds = Cfg->GetNumberField(TEXT("open_seconds"));
			SM.Config.OpenAmount = Cfg->GetNumberField(TEXT("open_amount"));
			double AutoClose = 0; Cfg->TryGetNumberField(TEXT("auto_close_seconds"), AutoClose);
			SM.Config.AutoCloseSeconds = AutoClose;
			bool bLocked = false; Cfg->TryGetBoolField(TEXT("locked"), bLocked);
			SM.Config.bLocked = bLocked;
			int32 Index = 0;
			for (const TSharedPtr<FJsonValue>& StepValue : Case->GetArrayField(TEXT("steps")))
			{
				const TSharedPtr<FJsonObject> Step = StepValue->AsObject();
				const TSharedPtr<FJsonObject> Expect = Step->GetObjectField(TEXT("expect"));
				const TArray<FName> Events = Step->GetStringField(TEXT("op")) == TEXT("interact")
					? SM.Interact(Step->GetNumberField(TEXT("distance"))) : SM.Tick(Step->GetNumberField(TEXT("dt")));
				const FString Where = FString::Printf(TEXT("%s step %d"), *Case->GetStringField(TEXT("name")), Index++);
				TestEqual(Where + TEXT(" state"), FStudioInteractableSM::StateName(SM.State), Expect->GetStringField(TEXT("state")));
				TestEqual(Where + TEXT(" progress"), (double)SM.Progress, Expect->GetNumberField(TEXT("progress")), Tol);
				double Angle = 0;
				if (Expect->TryGetNumberField(TEXT("angle"), Angle)) { TestEqual(Where + TEXT(" angle"), (double)SM.AngleDegrees(), Angle, Tol); }
				TArray<FString> Want;
				for (const TSharedPtr<FJsonValue>& E : Expect->GetArrayField(TEXT("events"))) { Want.Add(E->AsString()); }
				TArray<FString> Got;
				for (const FName& E : Events) { Got.Add(E.ToString()); }
				TestEqual(Where + TEXT(" events"), FString::Join(Got, TEXT(",")), FString::Join(Want, TEXT(",")));
			}
		}
	});
}
