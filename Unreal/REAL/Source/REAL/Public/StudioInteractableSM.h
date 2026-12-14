#pragma once

#include "CoreMinimal.h"
#include "StudioInteractableSM.generated.h"

UENUM(BlueprintType)
enum class EStudioInteractableState : uint8 { Closed, Opening, Open, Closing };

/** Tuning for one interactable, imported from knowledge/data/interactables.json (never edited in the editor). */
USTRUCT(BlueprintType)
struct REAL_API FStudioInteractableConfig
{
	GENERATED_BODY()

	/** Metres (the data is engine-neutral; the actor converts to cm). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly) float InteractRangeM = 1.5f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, meta = (ClampMin = "0.01")) float OpenSeconds = 1.0f;
	/** Degrees. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly) float OpenAmount = 90.0f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) float AutoCloseSeconds = 0.0f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) bool bLocked = false;
};

/**
 * Engine-side port of knowledge/specs/interactable.md. Plain struct so the Automation Spec can run the shared test
 * vectors (interop/test_vectors/interactable.json) without a world.
 */
USTRUCT(BlueprintType)
struct REAL_API FStudioInteractableSM
{
	GENERATED_BODY()

	UPROPERTY(BlueprintReadOnly) FStudioInteractableConfig Config;
	UPROPERTY(BlueprintReadOnly) EStudioInteractableState State = EStudioInteractableState::Closed;
	UPROPERTY(BlueprintReadOnly) float Progress = 0.0f;
	float OpenTime = 0.0f;

	/** Events: out_of_range, locked, open_started, close_started, ignored_busy. */
	TArray<FName> Interact(float DistanceM);
	/** Events: opened, closed, close_started. */
	TArray<FName> Tick(float DeltaSeconds);
	float AngleDegrees() const;
	static FString StateName(EStudioInteractableState S);
};
