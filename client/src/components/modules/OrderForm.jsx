"use client";

import { useState, useEffect, useCallback } from "react";
import { Row, Col, Form, Button, Card, Badge, Spinner } from "react-bootstrap";
import { FiMapPin, FiPackage, FiDollarSign, FiCalendar, FiUpload, FiX } from "react-icons/fi";
import { debounce } from "lodash";
import toast from "react-hot-toast";
import { orderAPI } from "../../services/api";
import MapView from "./MapView";

const OrderForm = ({ onSuccess, onCancel }) => {
  const [formData, setFormData] = useState({
    customerPhone: "",
    pickupPlaceId: "",
    dropoffPlaceId: "",
    weight: "",
    dimensions: { length: "", width: "", height: "" },
    priority: "medium",
    deadline: "",
    consigner_attachments: [],
  });
  const [quote, setQuote] = useState(null);
  const [pickupSuggestions, setPickupSuggestions] = useState([]);
  const [dropoffSuggestions, setDropoffSuggestions] = useState([]);
  const [pickupInput, setPickupInput] = useState("");
  const [dropoffInput, setDropoffInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const debouncedLocationSearch = useCallback(
    debounce(async (input, type) => {
      if (input.length < 3) return;
      try {
        const response = await orderAPI.getLocationAutocomplete({ input });
        if (response.data.success) {
          if (type === "pickup") {
            setPickupSuggestions(response.data.data.suggestions);
          } else {
            setDropoffSuggestions(response.data.data.suggestions);
          }
        }
      } catch (error) {
        console.error("Error fetching location suggestions:", error);
      }
    }, 300),
    []
  );

  const handlePickupInputChange = (value) => {
    setPickupInput(value);
    debouncedLocationSearch(value, "pickup");
  };

  const handleDropoffInputChange = (value) => {
    setDropoffInput(value);
    debouncedLocationSearch(value, "dropoff");
  };

  const handlePickupSelect = (suggestion) => {
    setFormData((prev) => ({ ...prev, pickupPlaceId: suggestion.placeId }));
    setPickupInput(suggestion.description);
    setPickupSuggestions([]);
  };

  const handleDropoffSelect = (suggestion) => {
    setFormData((prev) => ({ ...prev, dropoffPlaceId: suggestion.placeId }));
    setDropoffInput(suggestion.description);
    setDropoffSuggestions([]);
  };

  useEffect(() => {
    const getQuote = async () => {
      if (
        formData.pickupPlaceId &&
        formData.dropoffPlaceId &&
        formData.weight &&
        formData.dimensions.length &&
        formData.dimensions.width &&
        formData.dimensions.height
      ) {
        try {
          setQuoteLoading(true);
          const response = await orderAPI.getQuote({
            pickupPlaceId: formData.pickupPlaceId,
            dropoffPlaceId: formData.dropoffPlaceId,
            weight: Number.parseFloat(formData.weight),
            dimensions: {
              length: Number.parseFloat(formData.dimensions.length),
              width: Number.parseFloat(formData.dimensions.width),
              height: Number.parseFloat(formData.dimensions.height),
            },
          });
          if (response.data.success) {
            setQuote(response.data.data);
          } else {
            toast.error(response.data.message || "Failed to get quote");
          }
        } catch (error) {
          toast.error("Failed to get quote. Please check your input."); // Improved error handling
        } finally {
          setQuoteLoading(false);
        }
      }
    };

    const timeoutId = setTimeout(getQuote, 500);
    return () => clearTimeout(timeoutId);
  }, [formData.pickupPlaceId, formData.dropoffPlaceId, formData.weight, formData.dimensions]);

  const handleInputChange = (field, value) => {
    if (field.includes(".")) {
      const [parent, child] = field.split(".");
      setFormData((prev) => ({
        ...prev,
        [parent]: { ...prev[parent], [child]: value },
      }));
    } else {
      setFormData((prev) => ({ ...prev, [field]: value }));
    }
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    if (files.length + formData.consigner_attachments.length > 5) {
      toast.error("Maximum 5 files allowed");
      return;
    }
    setFormData((prev) => ({
      ...prev,
      consigner_attachments: [...prev.consigner_attachments, ...files],
    }));
  };

  const removeFile = (index) => {
    setFormData((prev) => ({
      ...prev,
      consigner_attachments: prev.consigner_attachments.filter((_, i) => i !== index),
    }));
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.customerPhone) newErrors.customerPhone = "Customer phone number is required";
    if (!formData.pickupPlaceId) newErrors.pickupPlaceId = "Pickup location is required";
    if (!formData.dropoffPlaceId) newErrors.dropoffPlaceId = "Dropoff location is required";
    if (!formData.weight || formData.weight <= 0) newErrors.weight = "Valid weight is required";
    if (!formData.dimensions.length || formData.dimensions.length <= 0)
      newErrors["dimensions.length"] = "Valid length is required";
    if (!formData.dimensions.width || formData.dimensions.width <= 0)
      newErrors["dimensions.width"] = "Valid width is required";
    if (!formData.dimensions.height || formData.dimensions.height <= 0)
      newErrors["dimensions.height"] = "Valid height is required";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) {
      toast.error("Please fix the errors in the form");
      return;
    }
    try {
      setLoading(true);
      const submitData = new FormData();
      submitData.append("customerPhone", formData.customerPhone);
      submitData.append("pickupPlaceId", formData.pickupPlaceId);
      submitData.append("dropoffPlaceId", formData.dropoffPlaceId);
      submitData.append("weight", formData.weight);
      submitData.append("dimensions[length]", formData.dimensions.length);
      submitData.append("dimensions[width]", formData.dimensions.width);
      submitData.append("dimensions[height]", formData.dimensions.height);
      submitData.append("priority", formData.priority);
      if (formData.deadline) {
        submitData.append("deadline", formData.deadline);
      }
      formData.consigner_attachments.forEach((file) => {
        submitData.append("consigner_attachments", file);
      });
      const response = await orderAPI.createOrder(submitData);
      if (response.data.success) {
        toast.success("Order created successfully");
        onSuccess();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to create order");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Form onSubmit={handleSubmit}>
      <Row>
        <Col md={8}>
          <Card className="mb-4">
            <Card.Header>
              <h6 className="mb-0">Customer Information</h6>
            </Card.Header>
            <Card.Body>
              <Form.Group className="mb-3">
                <Form.Label>Customer Phone Number *</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="Enter customer phone number..."
                  value={formData.customerPhone}
                  onChange={(e) => handleInputChange("customerPhone", e.target.value)}
                  isInvalid={!!errors.customerPhone}
                />
                <Form.Control.Feedback type="invalid">{errors.customerPhone}</Form.Control.Feedback>
              </Form.Group>
            </Card.Body>
          </Card>

          <Card className="mb-4">
            <Card.Header>
              <h6 className="mb-0">
                <FiMapPin className="me-2" />
                Location Information
              </h6>
            </Card.Header>
            <Card.Body>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Pickup Location *</Form.Label>
                    <div className="position-relative">
                      <Form.Control
                        type="text"
                        placeholder="Enter pickup address..."
                        value={pickupInput}
                        onChange={(e) => handlePickupInputChange(e.target.value)}
                        isInvalid={!!errors.pickupPlaceId}
                      />
                      {pickupSuggestions.length > 0 && (
                        <div className="position-absolute w-100 bg-white border rounded mt-1" style={{ zIndex: 1000 }}>
                          {pickupSuggestions.map((suggestion, index) => (
                            <div
                              key={index}
                              className="p-2 border-bottom cursor-pointer hover-bg-light"
                              onClick={() => handlePickupSelect(suggestion)}
                            >
                              {suggestion.description}
                            </div>
                          ))}
                        </div>
                      )}
                      <Form.Control.Feedback type="invalid">{errors.pickupPlaceId}</Form.Control.Feedback>
                    </div>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Dropoff Location *</Form.Label>
                    <div className="position-relative">
                      <Form.Control
                        type="text"
                        placeholder="Enter dropoff address..."
                        value={dropoffInput}
                        onChange={(e) => handleDropoffInputChange(e.target.value)}
                        isInvalid={!!errors.dropoffPlaceId}
                      />
                      {dropoffSuggestions.length > 0 && (
                        <div className="position-absolute w-100 bg-white border rounded mt-1" style={{ zIndex: 1000 }}>
                          {dropoffSuggestions.map((suggestion, index) => (
                            <div
                              key={index}
                              className="p-2 border-bottom cursor-pointer hover-bg-light"
                              onClick={() => handleDropoffSelect(suggestion)}
                            >
                              {suggestion.description}
                            </div>
                          ))}
                        </div>
                      )}
                      <Form.Control.Feedback type="invalid">{errors.dropoffPlaceId}</Form.Control.Feedback>
                    </div>
                  </Form.Group>
                </Col>
              </Row>

              {quote && (
                <div className="mb-3">
                  <MapView
                    pickupLocation={quote.pickupLocation || { latitude: 0, longitude: 0 }} // Updated to use quote data
                    dropoffLocation={quote.dropoffLocation || { latitude: 0, longitude: 0 }} // Updated to use quote data
                    polyline={quote.routePolyline}
                    height="300px"
                  />
                </div>
              )}
            </Card.Body>
          </Card>

          <Card className="mb-4">
            <Card.Header>
              <h6 className="mb-0">
                <FiPackage className="me-2" />
                Cargo Information
              </h6>
            </Card.Header>
            <Card.Body>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Weight (kg) *</Form.Label>
                    <Form.Control
                      type="number"
                      step="0.1"
                      min="0"
                      placeholder="Enter weight..."
                      value={formData.weight}
                      onChange={(e) => handleInputChange("weight", e.target.value)}
                      isInvalid={!!errors.weight}
                    />
                    <Form.Control.Feedback type="invalid">{errors.weight}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Priority</Form.Label>
                    <Form.Select
                      value={formData.priority}
                      onChange={(e) => handleInputChange("priority", e.target.value)}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>

              <Row>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Length (cm) *</Form.Label>
                    <Form.Control
                      type="number"
                      step="0.1"
                      min="0"
                      placeholder="Length..."
                      value={formData.dimensions.length}
                      onChange={(e) => handleInputChange("dimensions.length", e.target.value)}
                      isInvalid={!!errors["dimensions.length"]}
                    />
                    <Form.Control.Feedback type="invalid">{errors["dimensions.length"]}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Width (cm) *</Form.Label>
                    <Form.Control
                      type="number"
                      step="0.1"
                      min="0"
                      placeholder="Width..."
                      value={formData.dimensions.width}
                      onChange={(e) => handleInputChange("dimensions.width", e.target.value)}
                      isInvalid={!!errors["dimensions.width"]}
                    />
                    <Form.Control.Feedback type="invalid">{errors["dimensions.width"]}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Height (cm) *</Form.Label>
                    <Form.Control
                      type="number"
                      step="0.1"
                      min="0"
                      placeholder="Height..."
                      value={formData.dimensions.height}
                      onChange={(e) => handleInputChange("dimensions.height", e.target.value)}
                      isInvalid={!!errors["dimensions.height"]}
                    />
                    <Form.Control.Feedback type="invalid">{errors["dimensions.height"]}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
              </Row>

              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Deadline (Optional)</Form.Label>
                    <Form.Control
                      type="datetime-local"
                      value={formData.deadline}
                      onChange={(e) => handleInputChange("deadline", e.target.value)}
                    />
                  </Form.Group>
                </Col>
              </Row>
            </Card.Body>
          </Card>

          <Card className="mb-4">
            <Card.Header>
              <h6 className="mb-0">
                <FiUpload className="me-2" />
                Attachments (Optional)
              </h6>
            </Card.Header>
            <Card.Body>
              <Form.Group className="mb-3">
                <Form.Label>Upload Files (Max 5 files)</Form.Label>
                <Form.Control
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                  onChange={handleFileUpload}
                  disabled={formData.consigner_attachments.length >= 5}
                />
                <Form.Text className="text-muted">
                  Supported formats: PDF, JPG, PNG, DOC, DOCX (Max 10MB per file)
                </Form.Text>
              </Form.Group>

              {formData.consigner_attachments.length > 0 && (
                <div>
                  <h6>Selected Files:</h6>
                  {formData.consigner_attachments.map((file, index) => (
                    <div
                      key={index}
                      className="d-flex justify-content-between align-items-center border rounded p-2 mb-2"
                    >
                      <span>{file.name}</span>
                      <Button variant="outline-danger" size="sm" onClick={() => removeFile(index)}>
                        <FiX />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>

        <Col md={4}>
          <Card className="mb-4 sticky-top">
            <Card.Header>
              <h6 className="mb-0">
                <FiDollarSign className="me-2" />
                Price Quote
              </h6>
            </Card.Header>
            <Card.Body>
              {quoteLoading ? (
                <div className="text-center py-4">
                  <Spinner animation="border" size="sm" />
                  <p className="mt-2 mb-0">Calculating quote...</p>
                </div>
              ) : quote ? (
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h4 className="mb-0">PKR {quote.price}</h4>
                    <Badge bg="success">Estimated</Badge>
                  </div>

                  <div className="mb-3">
                    <small className="text-muted">Distance: {quote.distance}km</small>
                    <br />
                    <small className="text-muted">Duration: {Math.round(quote.duration / 60)} minutes</small>
                  </div>

                  {quote.breakdown && (
                    <div className="mb-3">
                      <h6>Price Breakdown:</h6>
                      <div className="small">
                        <div className="d-flex justify-content-between">
                          <span>Base Cost:</span>
                          <span>PKR {quote.breakdown.baseCost}</span>
                        </div>
                        <div className="d-flex justify-content-between">
                          <span>Weight Cost:</span>
                          <span>PKR {quote.breakdown.weightCost}</span>
                        </div>
                        <div className="d-flex justify-content-between">
                          <span>Distance Cost:</span>
                          <span>PKR {quote.breakdown.distanceCost}</span>
                        </div>
                        <div className="d-flex justify-content-between">
                          <span>Volume Cost:</span>
                          <span>PKR {quote.breakdown.volumeCost}</span>
                        </div>
                        <hr />
                        <div className="d-flex justify-content-between fw-bold">
                          <span>Total:</span>
                          <span>PKR {quote.price}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="mb-3">
                    <small className="text-muted">
                      <FiCalendar className="me-1" />
                      Est. Pickup: {new Date(quote.estimatedPickupTime).toLocaleString()}
                    </small>
                    <br />
                    <small className="text-muted">
                      <FiCalendar className="me-1" />
                      Est. Delivery: {new Date(quote.estimatedDeliveryTime).toLocaleString()}
                    </small>
                  </div>
                </div>
              ) : (
                <div className="text-center py-4 text-muted">
                  <FiDollarSign size={48} className="mb-3 opacity-50" />
                  <p>Fill in the form to get a price quote</p>
                </div>
              )}
            </Card.Body>
          </Card>

          <div className="d-grid gap-2">
            <Button type="submit" variant="primary" size="lg" disabled={loading || !quote}>
              {loading ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  Creating Order...
                </>
              ) : (
                "Create Order"
              )}
            </Button>
            <Button variant="outline-secondary" onClick={onCancel} disabled={loading}>
              Cancel
            </Button>
          </div>
        </Col>
      </Row>
    </Form>
  );
};

export default OrderForm;