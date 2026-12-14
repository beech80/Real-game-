#include "StudioInteractableSM.h"

TArray<FName> FStudioInteractableSM::Interact(float DistanceM)
{
	if (DistanceM > Config.InteractRangeM) { return { TEXT("out_of_range") }; }
	if (Config.bLocked) { return { TEXT("locked") }; }
	if (State == EStudioInteractableState::Closed) { State = EStudioInteractableState::Opening; return { TEXT("open_started") }; }
	if (State == EStudioInteractableState::Open) { State = EStudioInteractableState::Closing; return { TEXT("close_started") }; }
	return { TEXT("ignored_busy") };
}

TArray<FName> FStudioInteractableSM::Tick(float DeltaSeconds)
{
	// double math: the shared vectors are checked to 1e-4 and float accumulation must not drift across engines
	if (State == EStudioInteractableState::Opening)
	{
		Progress = static_cast<float>(FMath::Min(1.0, static_cast<double>(Progress) + static_cast<double>(DeltaSeconds) / Config.OpenSeconds));
		if (Progress >= 1.0f) { State = EStudioInteractableState::Open; OpenTime = 0.0f; return { TEXT("opened") }; }
	}
	else if (State == EStudioInteractableState::Closing)
	{
		Progress = static_cast<float>(FMath::Max(0.0, static_cast<double>(Progress) - static_cast<double>(DeltaSeconds) / Config.OpenSeconds));
		if (Progress <= 0.0f) { State = EStudioInteractableState::Closed; return { TEXT("closed") }; }
	}
	else if (State == EStudioInteractableState::Open && Config.AutoCloseSeconds > 0.0f)
	{
		OpenTime += DeltaSeconds;
		if (OpenTime >= Config.AutoCloseSeconds) { State = EStudioInteractableState::Closing; return { TEXT("close_started") }; }
	}
	return {};
}

float FStudioInteractableSM::AngleDegrees() const
{
	const float P = Progress;
	return Config.OpenAmount * P * P * (3.0f - 2.0f * P);
}

FString FStudioInteractableSM::StateName(EStudioInteractableState S)
{
	switch (S)
	{
	case EStudioInteractableState::Closed: return TEXT("closed");
	case EStudioInteractableState::Opening: return TEXT("opening");
	case EStudioInteractableState::Open: return TEXT("open");
	default: return TEXT("closing");
	}
}
