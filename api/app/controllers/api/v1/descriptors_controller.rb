module Api
  module V1
    class DescriptorsController < ApplicationController
      before_action :set_descriptor, only: [:update, :destroy]

      # GET /api/v1/households/:household_id/descriptors
      def index
        descriptors = current_household.descriptors.order(:word)
        render json: descriptors.map { |d| descriptor_json(d) }
      end

      # POST /api/v1/households/:household_id/descriptors
      def create
        descriptor = current_household.descriptors.build(descriptor_params)

        if descriptor.save
          render json: descriptor_json(descriptor), status: :created
        else
          render json: { error: "Failed to create descriptor", details: descriptor.errors.full_messages }, status: :unprocessable_entity
        end
      end

      # PUT /api/v1/households/:household_id/descriptors/:id
      def update
        if @descriptor.update(descriptor_params)
          render json: descriptor_json(@descriptor)
        else
          render json: { error: "Failed to update descriptor", details: @descriptor.errors.full_messages }, status: :unprocessable_entity
        end
      end

      # DELETE /api/v1/households/:household_id/descriptors/:id
      def destroy
        @descriptor.destroy!
        render json: { message: "Descriptor deleted successfully" }, status: :ok
      end

      private

      def set_descriptor
        @descriptor = current_household.descriptors.find(params[:id])
      rescue ActiveRecord::RecordNotFound
        render json: { error: "Descriptor not found" }, status: :not_found
      end

      def descriptor_params
        params.require(:descriptor).permit(:word)
      end

      def descriptor_json(descriptor)
        {
          id: descriptor.id,
          word: descriptor.word,
          household_id: descriptor.household_id,
          created_at: descriptor.created_at,
          updated_at: descriptor.updated_at
        }
      end
    end
  end
end
