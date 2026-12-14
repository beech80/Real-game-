#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "StudioInteractableSM.h"
#include "StudioInteractable.generated.h"

class UStaticMeshComponent;
class USoundBase;

/**
 * Door, crate lid, anything that opens: a static base, a hinge, a moving part, sounds. Behaviour is the shared state
 * machine; tuning comes from the data row named by InteractableId (spawned by the StudioDataSpawn toolset).
 */
UCLASS(Blueprintable)
class REAL_API AStudioInteractable : public AActor
{
	GENERATED_BODY()

public:
	AStudioInteractable();

	/** Row id in knowledge/data/interactables.json, e.g. Door_Test_01. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Studio") FName InteractableId;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Studio") FStudioInteractableConfig Config;
	/** Local rotation axis of the hinge (Z for doors, X for lids). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Studio") FVector OpenAxis = FVector::UpVector;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Studio") TObjectPtr<USoundBase> OpenSound;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Studio") TObjectPtr<USoundBase> CloseSound;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Studio") TObjectPtr<USceneComponent> Root;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Studio") TObjectPtr<UStaticMeshComponent> Base;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Studio") TObjectPtr<USceneComponent> Hinge;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Studio") TObjectPtr<UStaticMeshComponent> MovingPart;

	/** Called by UStudioInteractorComponent. Returns the events (for tests and telemetry). */
	UFUNCTION(BlueprintCallable, Category = "Studio") TArray<FName> Interact(float DistanceCm);
	UFUNCTION(BlueprintPure, Category = "Studio") EStudioInteractableState GetState() const { return SM.State; }
	UFUNCTION(BlueprintPure, Category = "Studio") float GetAngle() const { return SM.AngleDegrees(); }

	/** Broadcast for every state-machine event (UI prompts, telemetry, VFX). */
	DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnInteractableEvent, FName, Event);
	UPROPERTY(BlueprintAssignable, Category = "Studio") FOnInteractableEvent OnEvent;

	virtual void Tick(float DeltaSeconds) override;
	virtual void BeginPlay() override;

private:
	FStudioInteractableSM SM;
	void HandleEvents(const TArray<FName>& Events);
};
